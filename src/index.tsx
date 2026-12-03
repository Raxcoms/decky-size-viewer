import { definePlugin } from "@decky/api";
import { PanelSection, PanelSectionRow, ToggleField, staticClasses } from "@decky/ui";
import { useEffect, useState } from "react";
import { defaults, getSettings, Settings, setSetting } from "./api";
import { startOverlay, updateSettings } from "./overlay";

function Content() {
  const [settings, setSettings] = useState<Settings>(defaults);
  useEffect(() => { void getSettings().then(setSettings).catch(console.error); }, []);
  const change = (key: keyof Settings, value: boolean) => {
    void setSetting(key, value).then((next) => { setSettings(next); updateSettings(next); }).catch(console.error);
  };
  return <PanelSection title="Cover information">
    <PanelSectionRow><ToggleField label="Installed size" description="Includes Steam compatibility data and shader cache" checked={settings.installed} onChange={(value) => change("installed", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label="Steam library location" checked={settings.disk} onChange={(value) => change("disk", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label="Required space" description="Show Steam's estimate for uninstalled games" checked={settings.required} onChange={(value) => change("required", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label="Download estimate" description="Based on cached public depot data" checked={settings.download} onChange={(value) => change("download", value)} /></PanelSectionRow>
    <PanelSectionRow><ToggleField label="Final size estimate" description="Based on cached public depot data" checked={settings.final} onChange={(value) => change("final", value)} /></PanelSectionRow>
  </PanelSection>;
}

export default definePlugin(() => {
  const stop = startOverlay(defaults);
  void getSettings().then(updateSettings).catch(console.error);
  return { name: "Size Viewer", titleView: <div className={staticClasses.Title}>Size Viewer</div>, content: <Content />, icon: <span>▣</span>, onDismount: stop };
});
