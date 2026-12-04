import { definePlugin } from "@decky/api";
import { ButtonItem, ColorPickerModal, DropdownItem, PanelSection, PanelSectionRow, ToggleField, showModal, staticClasses } from "@decky/ui";
import { useEffect, useState, useSyncExternalStore } from "react";
import { defaults, getSettings, resetStyleColors, Settings, setSetting, setStyleColor } from "./api";
import { startOverlay, updateSettings } from "./overlay";
import { getLocale, startLocale, subscribeLocale, t } from "./i18n";
import { ColorRole, colorParts, colorRoles, colorsFor, OverlayStyle, Placement, placementOptions, styleOptions } from "./styles";

function Content() {
  useSyncExternalStore(subscribeLocale, getLocale);
  const [settings, setSettings] = useState<Settings>(defaults);
  const [advanced, setAdvanced] = useState(false);
  useEffect(() => { void getSettings().then(setSettings).catch(console.error); }, []);
  const change = (key: "installed" | "disk" | "required" | "download" | "style" | "portrait_position" | "landscape_position", value: boolean | OverlayStyle | Placement) => {
    void setSetting(key, value).then((next) => { setSettings(next); updateSettings(next); }).catch(console.error);
  };
  const apply = (next: Settings) => { setSettings(next); updateSettings(next); };
  const chooseColor = (role: ColorRole) => {
    const style = settings.style;
    const [h, saturation, lightness, alpha] = colorParts(colorsFor(style, settings.style_colors)[role]);
    const labels = { background: "backgroundColor", text: "textColor", accent: "accentColor" } as const;
    const modal = showModal(<ColorPickerModal closeModal={() => modal.Close()} title={t(labels[role])}
      defaultH={h} defaultS={saturation} defaultL={lightness} defaultA={alpha}
      onConfirm={(color) => void setStyleColor(style, role, color).then(apply).catch(console.error)} />);
  };
  const colors = colorsFor(settings.style, settings.style_colors);
  const labels = { background: "backgroundColor", text: "textColor", accent: "accentColor" } as const;
  return <>
  <PanelSection title={t("coverInformation")}>
    <PanelSectionRow><ToggleField label={t("installedSize")} description={t("installedDescription")} checked={settings.installed} onChange={(value) => change("installed", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label={t("libraryLocation")} checked={settings.disk} onChange={(value) => change("disk", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label={t("requiredSpace")} description={t("requiredDescription")} checked={settings.required} onChange={(value) => change("required", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label={t("downloadEstimate")} description={t("depotDescription")} checked={settings.download} onChange={(value) => change("download", value)} /></PanelSectionRow>
  </PanelSection>
  <PanelSection title={t("styling")}>
    <style>{`.size-viewer-selectors button[role="combobox"] { width: 100%; min-width: 0; box-sizing: border-box; }`}</style>
    <div className="size-viewer-selectors">
    <PanelSectionRow><DropdownItem layout="below" label={t("overlayStyle")} menuLabel={t("overlayStyle")}
      selectedOption={settings.style} rgOptions={styleOptions.map((style) => ({ label: t(style), data: style }))}
      onChange={(option) => change("style", option.data as OverlayStyle)} /></PanelSectionRow>
    {(["portrait_position", "landscape_position"] as const).map((key) => <PanelSectionRow key={key}>
      <DropdownItem layout="below" label={t(key === "portrait_position" ? "portraitPosition" : "landscapePosition")}
        selectedOption={settings[key]} rgOptions={placementOptions.map((position) => ({ label: t(position), data: position }))}
        onChange={(option) => change(key, option.data as Placement)} />
    </PanelSectionRow>)}
    </div>
    <PanelSectionRow><ToggleField label={t("advancedColors")} checked={advanced} onChange={setAdvanced} /></PanelSectionRow>
    {advanced && colorRoles(settings.style).map((role) => <PanelSectionRow key={role}>
      <ButtonItem layout="below" onClick={() => chooseColor(role)}>
        <span style={{ display: "flex", alignItems: "center", justifyContent: "flex-start", gap: 8 }}>
          <span style={{ display: "inline-block", width: 18, height: 18, flexShrink: 0, background: colors[role], border: "1px solid #aaa", borderRadius: 3 }} />
          {t(labels[role])}
        </span>
      </ButtonItem>
    </PanelSectionRow>)}
    <PanelSectionRow><ButtonItem layout="below" onClick={() => void resetStyleColors(settings.style).then(apply).catch(console.error)}>{t("resetStyle")}</ButtonItem></PanelSectionRow>
  </PanelSection>
  </>;
}

export default definePlugin(() => {
  const stopLocale = startLocale();
  const stop = startOverlay(defaults);
  void getSettings().then(updateSettings).catch(console.error);
  return { name: "Size Viewer", titleView: <div className={staticClasses.Title}>Size Viewer</div>, content: <Content />, icon: <svg width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="1" fill="none" stroke="currentColor" strokeWidth="2" /><rect x="7" y="7" width="10" height="10" fill="currentColor" /></svg>, onDismount: () => { stop(); stopLocale(); } };
});
