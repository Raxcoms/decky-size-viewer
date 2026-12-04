import { callable } from "@decky/api";
import { ColorRole, OverlayStyle, StyleColors } from "./styles";

export interface Settings {
  installed: boolean;
  disk: boolean;
  required: boolean;
  download: boolean;
  style: OverlayStyle;
  style_colors: StyleColors;
}
export interface InstalledSize {
  bytes: number;
  library: string | null;
  incomplete: boolean;
}
export const defaults: Settings = { installed: true, disk: true, required: true, download: true, style: "classic", style_colors: {} };
export const getSettings = callable<[], Settings>("get_settings");
export const setSetting = callable<["installed" | "disk" | "required" | "download" | "style", boolean | OverlayStyle], Settings>("set_setting");
export const getInstalledSize = callable<[number], InstalledSize | null>("get_installed_size");

export const getEstimate = callable<[number, string], { download: number } | null>("get_estimate");

export type CachedValue = InstalledSize | { download: number } | number;
export const getSizeCache = callable<[], Record<string, CachedValue>>("get_size_cache");
export const putSizeCache = callable<[Record<string, CachedValue>], void>("put_size_cache");

export const setStyleColor = callable<[OverlayStyle, ColorRole, string], Settings>("set_style_color");
export const resetStyleColors = callable<[OverlayStyle], Settings>("reset_style_colors");
