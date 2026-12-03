import { definePlugin } from "@decky/api";
import { PanelSection, PanelSectionRow, ToggleField, staticClasses } from "@decky/ui";
import { useEffect, useState, useSyncExternalStore } from "react";
import { defaults, getSettings, Settings, setSetting } from "./api";
import { startOverlay, updateSettings } from "./overlay";
import { getLocale, startLocale, subscribeLocale, t } from "./i18n";

function Content() {
  useSyncExternalStore(subscribeLocale, getLocale);
  const [settings, setSettings] = useState<Settings>(defaults);
  useEffect(() => { void getSettings().then(setSettings).catch(console.error); }, []);
  const change = (key: keyof Settings, value: boolean) => {
    void setSetting(key, value).then((next) => { setSettings(next); updateSettings(next); }).catch(console.error);
  };
  return <PanelSection title={t("coverInformation")}>
    <PanelSectionRow><ToggleField label={t("installedSize")} description={t("installedDescription")} checked={settings.installed} onChange={(value) => change("installed", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label={t("libraryLocation")} checked={settings.disk} onChange={(value) => change("disk", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label={t("requiredSpace")} description={t("requiredDescription")} checked={settings.required} onChange={(value) => change("required", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label={t("downloadEstimate")} description={t("depotDescription")} checked={settings.download} onChange={(value) => change("download", value)} /></PanelSectionRow>
  </PanelSection>;
}

export default definePlugin(() => {
  const stopLocale = startLocale();
  const stop = startOverlay(defaults);
  void getSettings().then(updateSettings).catch(console.error);
  return { name: "Size Viewer", titleView: <div className={staticClasses.Title}>Size Viewer</div>, content: <Content />, icon: <svg width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="1" fill="none" stroke="currentColor" strokeWidth="2" /><rect x="7" y="7" width="10" height="10" fill="currentColor" /></svg>, onDismount: () => { stop(); stopLocale(); } };
});
