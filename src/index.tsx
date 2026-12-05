import { colorLabelStyle, panelStyles, swatchStyle } from "./uiStyles";
import { createSettingsQueue } from "./settingsQueue";
import { createSettingsSync } from "./settingsSync";
import { definePlugin, toaster } from "@decky/api";
import { ButtonItem, ConfirmModal, DropdownItem, Focusable, PanelSection, PanelSectionRow, SliderField, ToggleField, showModal, staticClasses } from "@decky/ui";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { clearSizeCache, defaults, getSettings, resetStyleColors, Settings, setSetting, setStyleColor, setAccentColor, setAdvancedColors } from "./api";
import { discardCacheWrites } from "./cacheWriter";
import { startOverlay, updateSettings } from "./overlay";
import { startLibrarySorting } from "./libraryHook";
import { getLocale, startLocale, subscribeLocale, t } from "./i18n";
import { ColorPicker } from "./ColorPicker";
import { AccentMode, AccentStatus, accentDefaults, accentModes, ColorRole, colorParts, colorRoles, colorsFor, diskColor, disksFor, OverlayStyle, Placement, placementOptions, styleOptions } from "./styles";

let pendingFocus: { id: string; scroll: number } | undefined;
let restoringPanel = false;

function ColorPickerModal({ render, restore, closeModal }: {
  render: (close: () => void, restore: () => void) => React.ReactNode;
  restore: () => void;
  closeModal?: () => void;
}) {
  return <>{render(() => closeModal?.(), restore)}</>;
}

function ResetConfirmation({ closeModal, onDismiss, onConfirm, title = t("resetStyle"), description = t("resetStyleConfirm") }: { closeModal: () => void; onDismiss: () => void; onConfirm: () => void; title?: string; description?: string }) {
  useLayoutEffect(() => () => onDismiss(), []);
  return <ConfirmModal strTitle={title} strDescription={description}
    onCancel={closeModal} onOK={() => { onConfirm(); closeModal(); }} />;
}

type NavigationHandle = { TakeFocus: () => boolean };
const Navigation = Focusable as React.ComponentType<React.ComponentProps<typeof Focusable> & { navRef?: React.Ref<NavigationHandle> }>;

function openColorPicker(picker: (close: () => void, restore: () => void) => React.ReactNode, event: MouseEvent, navigation: NavigationHandle | null) {
  const target = event.currentTarget as Element;
  const panel = target.closest('[role="tabpanel"]');
  const scrollTop = panel?.scrollTop;
  pendingFocus = { id: target.closest<HTMLElement>("[data-size-focus]")?.dataset.sizeFocus || "", scroll: scrollTop ?? 0 };
  const controller = (window as any).FocusNavController;
  const tree = controller?.GetActiveContext?.()?.m_rgGamepadNavigationTrees?.find(
    (item: any) => item.Root?.Element?.contains(target),
  );
  const findNode = (node: any): any => {
    if (!node) return undefined;
    if (node.Element === target || target.contains(node.Element)) return node;
    for (const child of node.m_rgChildren || []) {
      const found = findNode(child);
      if (found) return found;
    }
    return undefined;
  };
  let restoring = false;
  const restoreFocus = () => {
    if (restoring) return;
    restoring = true;
    target.ownerDocument.defaultView?.requestAnimationFrame(() => {
      if (!target.isConnected) return;
      navigation?.TakeFocus();
      findNode(tree?.Root)?.BTakeFocus?.();
      if (panel && scrollTop !== undefined) panel.scrollTo({ top: scrollTop, behavior: "instant" });
    });
  };
  showModal(<ColorPickerModal render={picker} restore={restoreFocus} />);
}

function ColorButton({ id, onClick, children }: { id: string; onClick: (event: MouseEvent, navigation: NavigationHandle | null) => void; children: React.ReactNode }) {
  const navigation = useRef<NavigationHandle>(null);
  return <Navigation data-size-focus={id} navRef={navigation} flow-children="column"><ButtonItem layout="below" onClick={(event) => onClick(event, navigation.current)}>{children}</ButtonItem></Navigation>;
}

let panelSettings: Settings = defaults;
const queueSettings = createSettingsQueue<Settings>();
const settingsSync = createSettingsSync<Settings>(window);
const settingsSource = Symbol("size-viewer-settings");
let pluginActive = false;
let stopSorting: (() => void) | undefined;
let stopOverlay: (() => void) | undefined;
let clearingCache = false;

async function resetCache() {
  if (clearingCache) return;
  clearingCache = true;
  const stop = stopSorting;
  stopSorting = undefined;
  stop?.();
  stopOverlay?.();
  stopOverlay = undefined;
  try {
    await discardCacheWrites();
    await clearSizeCache();
  } catch (error) { notifyFailure(t("cacheClearFailure"), error); }
  finally {
    clearingCache = false;
    if (pluginActive) {
      stopOverlay = startOverlay(panelSettings, (error) => notifyFailure(t("overlayFailure"), error));
      applyPluginSettings(panelSettings);
    }
  }
}

function notifyFailure(message: string, error: unknown): void {
  console.error("Size Viewer", error);
  try { toaster.toast({ title: "Size Viewer", body: message }); } catch (toastError) { console.error(toastError); }
}

function sortingFailed(error: unknown): void {
  if (!pluginActive) return;
  notifyFailure(t("sortFailure"), error);
  applyPluginSettings({ ...panelSettings, custom_sort: false });
  void queueSettings(() => setSetting("custom_sort", false), applyPluginSettings).catch((saveError) => {
    notifyFailure(t("settingsSaveFailure"), saveError);
  });
}

function applyPluginSettings(next: Settings, broadcast = true): void {
  panelSettings = next;
  updateSettings(next);
  if (pluginActive && !clearingCache && next.custom_sort && !stopSorting) {
    try { stopSorting = startLibrarySorting(sortingFailed); }
    catch (error) { queueMicrotask(() => sortingFailed(error)); }
  } else if ((!pluginActive || !next.custom_sort) && stopSorting) {
    const stop = stopSorting;
    stopSorting = undefined;
    try { stop(); } catch (error) { console.error(error); }
  }
  if (broadcast) settingsSync.publish(next, settingsSource);
}

function rememberSelector(event: React.MouseEvent<HTMLDivElement>) {
  const button = (event.target as Element).closest('[role="combobox"]');
  if (!button) return;
  const wrapper = button.closest<HTMLElement>("[data-size-focus]");
  const panel = button.closest('[role="tabpanel"]');
  if (wrapper?.dataset.sizeFocus) pendingFocus = { id: wrapper.dataset.sizeFocus, scroll: panel?.scrollTop ?? 0 };
}

function Content() {
  useSyncExternalStore(subscribeLocale, getLocale);
  const [settings, setSettings] = useState<Settings>(() => panelSettings);
  const navigation = useRef<NavigationHandle>(null);
  const advanced = settings.advanced_colors[settings.style] ?? false;
  useEffect(() => {
    const unsubscribe = settingsSync.subscribe((value) => setSettings(value));
    void queueSettings(getSettings, applyPluginSettings).catch((error) => notifyFailure(t("settingsLoadFailure"), error));
    return unsubscribe;
  }, []);
  useLayoutEffect(() => {
    const pending = pendingFocus;
    if (!pending) return;
    const controller = (window as any).FocusNavController;
    const tree = controller?.GetActiveContext?.()?.m_rgGamepadNavigationTrees?.find((item: any) => item.id === "QuickAccess-NA");
    const root = tree?.Root?.Element as HTMLElement | undefined;
    const target = Array.from(root?.querySelectorAll("button") || []).find((button) => button.closest<HTMLElement>("[data-size-focus]")?.dataset.sizeFocus === pending.id);
    if (!target) return;
    const findNode = (node: any): any => {
      if (!node) return undefined;
      if (node.Element === target) return node;
      for (const child of node.m_rgChildren || []) {
        const found = findNode(child);
        if (found) return found;
      }
      return undefined;
    };
    const restoringScrollPanel = target.closest('[role="tabpanel"]');
    if (restoringScrollPanel) restoringScrollPanel.scrollTo({ top: pending.scroll, behavior: "instant" });
    target.ownerDocument.defaultView?.requestAnimationFrame(() => {
      if (pendingFocus !== pending || !target.isConnected || !tree?.IsActiveFocusNavTree?.()) return;
      restoringPanel = true;
      findNode(tree.Root)?.BTakeFocus?.();
      const panel = target.closest('[role="tabpanel"]');
      if (panel) panel.scrollTo({ top: pending.scroll, behavior: "instant" });
      pendingFocus = undefined;
      target.ownerDocument.defaultView?.setTimeout(() => { restoringPanel = false; }, 700);
    });
  });
  const change = (key: "installed" | "disk" | "required" | "download" | "custom_sort" | "style" | "portrait_position" | "landscape_position" | "accent_installed_mode" | "accent_uninstalled_mode" | "accent_thickness", value: boolean | number | OverlayStyle | Placement | AccentMode) => {
    void queueSettings(() => setSetting(key, value), apply).catch((error) => notifyFailure(t("settingsSaveFailure"), error));
  };
  const apply = (next: Settings) => { applyPluginSettings(next); setSettings(next); };
  const chooseColor = (role: ColorRole, event: MouseEvent, scope: NavigationHandle | null) => {
    const style = settings.style;
    const [h, saturation, lightness, alpha] = colorParts(colorsFor(style, settings.style_colors)[role]);
    const labels = { background: "backgroundColor", text: "textColor", accent: "accentColor" } as const;
    openColorPicker((close, restore) => <ColorPicker onDismiss={restore} closeModal={close} title={t(labels[role])}
      initial={[h, saturation, lightness, alpha]}
      onConfirm={(color) => void queueSettings(() => setStyleColor(style, role, color), apply).catch(console.error)} />, event, scope);
  };
  const folders = (window as any).installFolderStore?.AllInstallFolders || [];
  const disks = disksFor(folders);
  const chooseAccent = (status: AccentStatus | "disk", key: string, label: string, color: string, event: MouseEvent, scope: NavigationHandle | null) => {
    const style = settings.style;
    openColorPicker((close, restore) => <ColorPicker onDismiss={restore} closeModal={close} title={label}
      initial={colorParts(color)} onConfirm={(value) => void queueSettings(() => setAccentColor(style, status, key, value), apply).catch(console.error)} />, event, scope);
  };
  const colors = colorsFor(settings.style, settings.style_colors);
  const labels = { background: "backgroundColor", text: "textColor", accent: "accentColor" } as const;
  return <Navigation navRef={navigation} flow-children="column" className="size-viewer-panel">
  <style>{panelStyles}</style>
  <PanelSection title={t("installedTitles")}>
    <div onFocusCapture={(event) => {
      const panel = event.currentTarget.closest('[role="tabpanel"]');
      // Steam scrolls to the control and can leave the section heading clipped.
      if (panel && !pendingFocus && !restoringPanel) requestAnimationFrame(() => {
        if (!pendingFocus && !restoringPanel) panel.scrollTo({ top: 0, behavior: "auto" });
      });
    }}><PanelSectionRow><ToggleField label={t("installedSize")} description={t("installedDescription")} checked={settings.installed} onChange={(value) => change("installed", value)} /></PanelSectionRow></div>
    <PanelSectionRow><ToggleField label={t("libraryLocation")} checked={settings.disk} onChange={(value) => change("disk", value)} /></PanelSectionRow>
  </PanelSection>
  <PanelSection title={t("uninstalledTitles")}>
    <PanelSectionRow><ToggleField label={t("requiredSpace")} description={t("requiredDescription")} checked={settings.required} onChange={(value) => change("required", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label={t("downloadEstimate")} description={t("depotDescription")} checked={settings.download} onChange={(value) => change("download", value)} /></PanelSectionRow>
  </PanelSection>
  <PanelSection title={t("librarySorting")}>
    <PanelSectionRow><ToggleField label={t("customSort")} description={t("customSortDescription")} checked={settings.custom_sort} onChange={(value) => change("custom_sort", value)} /></PanelSectionRow>
  </PanelSection>
  <PanelSection title={t("styling")}>
    <div className="size-viewer-selectors">
    <PanelSectionRow><div data-size-focus="selector:style" onClickCapture={rememberSelector}><DropdownItem layout="below" label={t("overlayStyle")} menuLabel={t("overlayStyle")}
      selectedOption={settings.style} rgOptions={styleOptions.map((style) => ({ label: t(style), data: style }))}
      onChange={(option) => change("style", option.data as OverlayStyle)} /></div></PanelSectionRow>
    </div>
  </PanelSection>
  <PanelSection title={t("accent")}>
    <div className="size-viewer-selectors">
    {(["accent_installed_mode", "accent_uninstalled_mode"] as const).map((key) => <PanelSectionRow key={key}>
      <div data-size-focus={`selector:${key}`} onClickCapture={rememberSelector}><DropdownItem layout="below" label={t(key === "accent_installed_mode" ? "installedAccentMode" : "uninstalledAccentMode")}
        selectedOption={settings[key]} rgOptions={accentModes.map((mode) => ({ label: t(mode), data: mode }))}
        onChange={(option) => change(key, option.data as AccentMode)} /></div>
    </PanelSectionRow>)}
    {(settings.accent_installed_mode !== "hidden" || settings.accent_uninstalled_mode !== "hidden") && <PanelSectionRow>
      <SliderField label={t("accentThickness")} value={settings.accent_thickness} min={1} max={10} step={1} showValue onChange={(value) => change("accent_thickness", value)} />
    </PanelSectionRow>}
    </div>
  </PanelSection>
  <PanelSection title={t("placement")}>
    <div className="size-viewer-selectors">
    {(["portrait_position", "landscape_position"] as const).map((key) => <PanelSectionRow key={key}>
      <div data-size-focus={`selector:${key}`} onClickCapture={rememberSelector}><DropdownItem layout="below" label={t(key === "portrait_position" ? "portraitPosition" : "landscapePosition")}
        selectedOption={settings[key]} rgOptions={placementOptions.map((position) => ({ label: t(position), data: position }))}
        onChange={(option) => change(key, option.data as Placement)} /></div>
    </PanelSectionRow>)}
    </div>
  </PanelSection>
  <PanelSection title={t("colorSettings")}>
    <PanelSectionRow><ToggleField label={t("advancedColors")} checked={advanced} onChange={(value) => void queueSettings(() => setAdvancedColors(settings.style, value), apply).catch(console.error)} /></PanelSectionRow>
    {advanced && colorRoles(settings.style).filter((role) => role !== "accent" || (settings.accent_installed_mode === "solid" || settings.accent_uninstalled_mode === "solid")).map((role) => <PanelSectionRow key={role}>
      <ColorButton id={`style:${role}`} onClick={(event, scope) => chooseColor(role, event, scope)}>
        <span style={colorLabelStyle}>
          <span style={swatchStyle(colors[role])} />
          {t(labels[role])}
        </span>
      </ColorButton>
    </PanelSectionRow>)}
    {advanced && (settings.accent_installed_mode === "solid" || settings.accent_uninstalled_mode === "solid") && settings.style === "text" && <PanelSectionRow>
      <ColorButton id="style:accent" onClick={(event, scope) => chooseColor("accent", event, scope)}><span style={colorLabelStyle}><span style={swatchStyle(colors.accent)} />{t("accentColor")}</span></ColorButton>
    </PanelSectionRow>}
    {advanced && (settings.accent_installed_mode === "dynamic" || settings.accent_uninstalled_mode === "dynamic") && (["installable", "unavailable", "unknown"] as AccentStatus[]).filter((status) => status === "unknown" || settings.accent_uninstalled_mode === "dynamic").map((status) => {
      const label = t(status === "installable" ? "installableColor" : status === "unavailable" ? "unavailableColor" : "unknownColor");
      const color = settings.style_accent_colors[settings.style]?.[status] || accentDefaults[status];
      return <PanelSectionRow key={status}><ColorButton id={`status:${status}`} onClick={(event, scope) => chooseAccent(status, status, label, color, event, scope)}><span style={colorLabelStyle}><span style={swatchStyle(color)} />{label}</span></ColorButton></PanelSectionRow>;
    })}
    {advanced && settings.accent_installed_mode === "dynamic" && disks.map(({ key, label: name }) => {
      const label = t("diskColor", { disk: name });
      const color = diskColor(key, folders, settings.style_disk_colors[settings.style] || {});
      return <PanelSectionRow key={key}><ColorButton id={`disk:${key}`} onClick={(event, scope) => chooseAccent("disk", key, label, color, event, scope)}><span style={colorLabelStyle}><span style={swatchStyle(color)} />{label}</span></ColorButton></PanelSectionRow>;
    })}
    {advanced && <PanelSectionRow><ColorButton id="reset:style" onClick={(event, scope) => {
      const style = settings.style;
      openColorPicker((close, restore) => <ResetConfirmation closeModal={close} onDismiss={restore}
        onConfirm={() => void queueSettings(() => resetStyleColors(style), apply).catch(console.error)} />, event, scope);
    }}>{t("resetStyle")}</ColorButton></PanelSectionRow>}
  </PanelSection>
  <PanelSection title={t("cacheSection")}>
    <PanelSectionRow><ColorButton id="reset:cache" onClick={(event, scope) => {
      openColorPicker((close, restore) => <ResetConfirmation closeModal={close} onDismiss={restore}
        title={t("clearCache")} description={t("clearCacheConfirm")} onConfirm={() => void resetCache()} />, event, scope);
    }}>{t("clearCache")}</ColorButton></PanelSectionRow>
  </PanelSection>
  </Navigation>;
}

export default definePlugin(() => {
  const stopLocale = startLocale();
  pluginActive = true;
  const unsubscribeSettings = settingsSync.subscribe((value, source) => {
    if (pluginActive && source !== settingsSource) applyPluginSettings(value, false);
  });
  stopOverlay = startOverlay(defaults, (error) => notifyFailure(t("overlayFailure"), error));
  void queueSettings(getSettings, applyPluginSettings).catch((error) => notifyFailure(t("settingsLoadFailure"), error));
  return { name: "Size Viewer", titleView: <div className={staticClasses.Title}>Size Viewer</div>, content: <Content />, icon: <svg width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="1" fill="none" stroke="currentColor" strokeWidth="2" /><rect x="7" y="7" width="10" height="10" fill="currentColor" /></svg>, onDismount: () => { pluginActive = false; unsubscribeSettings(); if (stopSorting) { stopSorting(); stopSorting = undefined; } stopOverlay?.(); stopOverlay = undefined; stopLocale(); } };
});
