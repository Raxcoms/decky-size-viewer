import { createSettingsQueue } from "./settingsQueue";
import { definePlugin } from "@decky/api";
import { ButtonItem, DropdownItem, Focusable, PanelSection, PanelSectionRow, SliderField, ToggleField, showModal, staticClasses } from "@decky/ui";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { defaults, getSettings, resetStyleColors, Settings, setSetting, setStyleColor, setAccentColor, setAdvancedColors } from "./api";
import { startOverlay, updateSettings } from "./overlay";
import { getLocale, startLocale, subscribeLocale, t } from "./i18n";
import { ColorPicker } from "./ColorPicker";
import { AccentMode, AccentStatus, accentDefaults, accentModes, ColorRole, colorParts, colorRoles, colorsFor, diskColor, disksFor, OverlayStyle, Placement, placementOptions, styleOptions } from "./styles";

let pendingFocus: { label: string; scroll: number } | undefined;

function ColorPickerModal({ render, restore, closeModal }: {
  render: (close: () => void, restore: () => void) => React.ReactNode;
  restore: () => void;
  closeModal?: () => void;
}) {
  return <>{render(() => closeModal?.(), restore)}</>;
}

type NavigationHandle = { TakeFocus: () => boolean };
const Navigation = Focusable as React.ComponentType<React.ComponentProps<typeof Focusable> & { navRef?: React.Ref<NavigationHandle> }>;

function openColorPicker(picker: (close: () => void, restore: () => void) => React.ReactNode, event: MouseEvent, navigation: NavigationHandle | null) {
  const target = event.currentTarget as Element;
  const panel = target.closest('[role="tabpanel"]');
  const scrollTop = panel?.scrollTop;
  pendingFocus = { label: target.textContent?.trim() || "", scroll: scrollTop ?? 0 };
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
      if (panel && scrollTop !== undefined) panel.scrollTop = scrollTop;
    });
  };
  showModal(<ColorPickerModal render={picker} restore={restoreFocus} />);
}

function ColorButton({ onClick, children }: { onClick: (event: MouseEvent, navigation: NavigationHandle | null) => void; children: React.ReactNode }) {
  const navigation = useRef<NavigationHandle>(null);
  return <Navigation navRef={navigation} flow-children="column"><ButtonItem layout="below" onClick={(event) => onClick(event, navigation.current)}>{children}</ButtonItem></Navigation>;
}

let panelSettings: Settings = defaults;
const queueSettings = createSettingsQueue<Settings>();

function Content() {
  useSyncExternalStore(subscribeLocale, getLocale);
  const [settings, setSettings] = useState<Settings>(() => panelSettings);
  const navigation = useRef<NavigationHandle>(null);
  const advanced = settings.advanced_colors[settings.style] ?? false;
  useEffect(() => { void queueSettings(getSettings, (value) => { panelSettings = value; setSettings(value); }).catch(console.error); }, []);
  useLayoutEffect(() => {
    const pending = pendingFocus;
    if (!pending) return;
    const controller = (window as any).FocusNavController;
    const tree = controller?.GetActiveContext?.()?.m_rgGamepadNavigationTrees?.find((item: any) => item.id === "QuickAccess-NA");
    const root = tree?.Root?.Element as HTMLElement | undefined;
    const target = Array.from(root?.querySelectorAll("button") || []).find((button) => button.textContent?.trim() === pending.label);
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
    target.ownerDocument.defaultView?.requestAnimationFrame(() => {
      if (pendingFocus !== pending || !target.isConnected) return;
      findNode(tree.Root)?.BTakeFocus?.();
      const panel = target.closest('[role="tabpanel"]');
      if (panel) panel.scrollTop = pending.scroll;
      pendingFocus = undefined;
    });
  });
  const change = (key: "installed" | "disk" | "required" | "download" | "style" | "portrait_position" | "landscape_position" | "accent_installed_mode" | "accent_uninstalled_mode" | "accent_thickness", value: boolean | number | OverlayStyle | Placement | AccentMode) => {
    void queueSettings(() => setSetting(key, value), apply).catch(console.error);
  };
  const apply = (next: Settings) => { panelSettings = next; setSettings(next); updateSettings(next); };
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
    openColorPicker((close, restore) => <ColorPicker onDismiss={restore} closeModal={close} title={label}
      initial={colorParts(color)} onConfirm={(value) => void queueSettings(() => setAccentColor(status, key, value), apply).catch(console.error)} />, event, scope);
  };
  const colors = colorsFor(settings.style, settings.style_colors);
  const labels = { background: "backgroundColor", text: "textColor", accent: "accentColor" } as const;
  return <Navigation navRef={navigation} flow-children="column" className="size-viewer-panel">
  <style>{`.size-viewer-panel > div > div:first-child > div { color: #8b929a; }`}</style>
  <PanelSection title={t("installedTitles")}>
    <div onFocusCapture={(event) => {
      const panel = event.currentTarget.closest('[role="tabpanel"]');
      // Steam scrolls to the control and can leave the section heading clipped.
      if (panel) requestAnimationFrame(() => panel.scrollTo({ top: 0, behavior: "auto" }));
    }}><PanelSectionRow><ToggleField label={t("installedSize")} description={t("installedDescription")} checked={settings.installed} onChange={(value) => change("installed", value)} /></PanelSectionRow></div>
    <PanelSectionRow><ToggleField label={t("libraryLocation")} checked={settings.disk} onChange={(value) => change("disk", value)} /></PanelSectionRow>
  </PanelSection>
  <PanelSection title={t("uninstalledTitles")}>
    <PanelSectionRow><ToggleField label={t("requiredSpace")} description={t("requiredDescription")} checked={settings.required} onChange={(value) => change("required", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label={t("downloadEstimate")} description={t("depotDescription")} checked={settings.download} onChange={(value) => change("download", value)} /></PanelSectionRow>
  </PanelSection>
  <PanelSection title={t("styling")}>
    <style>{`.size-viewer-selectors button[role="combobox"] { width: 100%; min-width: 0; box-sizing: border-box; }`}</style>
    <div className="size-viewer-selectors">
    <PanelSectionRow><DropdownItem layout="below" label={t("overlayStyle")} menuLabel={t("overlayStyle")}
      selectedOption={settings.style} rgOptions={styleOptions.map((style) => ({ label: t(style), data: style }))}
      onChange={(option) => change("style", option.data as OverlayStyle)} /></PanelSectionRow>
    </div>
  </PanelSection>
  <PanelSection title={t("accent")}>
    <div className="size-viewer-selectors">
    {(["accent_installed_mode", "accent_uninstalled_mode"] as const).map((key) => <PanelSectionRow key={key}>
      <DropdownItem layout="below" label={t(key === "accent_installed_mode" ? "installedAccentMode" : "uninstalledAccentMode")}
        selectedOption={settings[key]} rgOptions={accentModes.map((mode) => ({ label: t(mode), data: mode }))}
        onChange={(option) => change(key, option.data as AccentMode)} />
    </PanelSectionRow>)}
    {(settings.accent_installed_mode !== "hidden" || settings.accent_uninstalled_mode !== "hidden") && <PanelSectionRow>
      <SliderField label={t("accentThickness")} value={settings.accent_thickness} min={1} max={10} step={1} showValue onChange={(value) => change("accent_thickness", value)} />
    </PanelSectionRow>}
    </div>
  </PanelSection>
  <PanelSection title={t("placement")}>
    <div className="size-viewer-selectors">
    {(["portrait_position", "landscape_position"] as const).map((key) => <PanelSectionRow key={key}>
      <DropdownItem layout="below" label={t(key === "portrait_position" ? "portraitPosition" : "landscapePosition")}
        selectedOption={settings[key]} rgOptions={placementOptions.map((position) => ({ label: t(position), data: position }))}
        onChange={(option) => change(key, option.data as Placement)} />
    </PanelSectionRow>)}
    </div>
  </PanelSection>
  <PanelSection title={t("colorSettings")}>
    <PanelSectionRow><ToggleField label={t("advancedColors")} checked={advanced} onChange={(value) => void queueSettings(() => setAdvancedColors(settings.style, value), apply).catch(console.error)} /></PanelSectionRow>
    {advanced && colorRoles(settings.style).filter((role) => role !== "accent" || (settings.accent_installed_mode === "solid" || settings.accent_uninstalled_mode === "solid")).map((role) => <PanelSectionRow key={role}>
      <ColorButton onClick={(event, scope) => chooseColor(role, event, scope)}>
        <span style={{ display: "flex", width: "100%", textAlign: "left", alignItems: "center", justifyContent: "flex-start", gap: 8 }}>
          <span style={{ display: "inline-block", width: 18, height: 18, flexShrink: 0, background: colors[role], border: "1px solid #aaa", borderRadius: 3 }} />
          {t(labels[role])}
        </span>
      </ColorButton>
    </PanelSectionRow>)}
    {advanced && (settings.accent_installed_mode === "solid" || settings.accent_uninstalled_mode === "solid") && settings.style === "text" && <PanelSectionRow>
      <ColorButton onClick={(event, scope) => chooseColor("accent", event, scope)}><span style={{ display: "flex", width: "100%", textAlign: "left", alignItems: "center", justifyContent: "flex-start", gap: 8 }}><span style={{ width: 18, height: 18, flexShrink: 0, background: colors.accent, border: "1px solid #aaa", borderRadius: 3 }} />{t("accentColor")}</span></ColorButton>
    </PanelSectionRow>}
    {advanced && (settings.accent_installed_mode === "dynamic" || settings.accent_uninstalled_mode === "dynamic") && (["installable", "unavailable", "unknown"] as AccentStatus[]).filter((status) => status === "unknown" || settings.accent_uninstalled_mode === "dynamic").map((status) => {
      const label = t(status === "installable" ? "installableColor" : status === "unavailable" ? "unavailableColor" : "unknownColor");
      const color = settings.accent_colors[status] || accentDefaults[status];
      return <PanelSectionRow key={status}><ColorButton onClick={(event, scope) => chooseAccent(status, status, label, color, event, scope)}><span style={{ display: "flex", width: "100%", textAlign: "left", alignItems: "center", justifyContent: "flex-start", gap: 8 }}><span style={{ width: 18, height: 18, flexShrink: 0, background: color, border: "1px solid #aaa", borderRadius: 3 }} />{label}</span></ColorButton></PanelSectionRow>;
    })}
    {advanced && settings.accent_installed_mode === "dynamic" && disks.map(({ key, label: name }) => {
      const label = t("diskColor", { disk: name });
      const color = diskColor(key, folders, settings.disk_colors);
      return <PanelSectionRow key={key}><ColorButton onClick={(event, scope) => chooseAccent("disk", key, label, color, event, scope)}><span style={{ display: "flex", width: "100%", textAlign: "left", alignItems: "center", justifyContent: "flex-start", gap: 8 }}><span style={{ width: 18, height: 18, flexShrink: 0, background: color, border: "1px solid #aaa", borderRadius: 3 }} />{label}</span></ColorButton></PanelSectionRow>;
    })}
    <PanelSectionRow><ButtonItem layout="below" onClick={() => void queueSettings(() => resetStyleColors(settings.style), apply).catch(console.error)}>{t("resetStyle")}</ButtonItem></PanelSectionRow>
  </PanelSection>
  </Navigation>;
}

export default definePlugin(() => {
  const stopLocale = startLocale();
  const stop = startOverlay(defaults);
  void queueSettings(getSettings, (value) => { panelSettings = value; updateSettings(value); }).catch(console.error);
  return { name: "Size Viewer", titleView: <div className={staticClasses.Title}>Size Viewer</div>, content: <Content />, icon: <svg width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="1" fill="none" stroke="currentColor" strokeWidth="2" /><rect x="7" y="7" width="10" height="10" fill="currentColor" /></svg>, onDismount: () => { stop(); stopLocale(); } };
});
