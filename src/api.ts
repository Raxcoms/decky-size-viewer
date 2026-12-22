import { callable } from "@decky/api";
import { AccentColors, AccentMode, AccentStatus, ColorRole, OverlayStyle, Placement, StyleColors } from "./styles";

export interface Settings {
  installed: boolean;
  disk: boolean;
  required: boolean;
  download: boolean;
  custom_sort: boolean;
  style: OverlayStyle;
  portrait_position: Placement;
  landscape_position: Placement;
  style_colors: StyleColors;
  advanced_colors: Partial<Record<OverlayStyle, boolean>>;
  accent_thickness: number;
  accent_installed_mode: AccentMode;
  accent_uninstalled_mode: AccentMode;
  accent_colors: AccentColors;
  disk_colors: Record<string, string>;
  style_accent_colors: Partial<Record<OverlayStyle, AccentColors>>;
  style_disk_colors: Partial<Record<OverlayStyle, Record<string, string>>>;
}
export interface InstalledSize {
  bytes: number;
  library: string | null;
  incomplete: boolean;
}
export const defaults: Settings = { installed: true, disk: true, required: true, download: true, custom_sort: true, style: "classic", portrait_position: "top", landscape_position: "right", style_colors: {}, advanced_colors: {}, accent_thickness: 2, accent_installed_mode: "dynamic", accent_uninstalled_mode: "dynamic", accent_colors: {}, disk_colors: {}, style_accent_colors: {}, style_disk_colors: {} };
export const getSettings = callable<[], Settings>("get_settings");
export const setSetting = callable<["installed" | "disk" | "required" | "download" | "custom_sort" | "style" | "portrait_position" | "landscape_position" | "accent_installed_mode" | "accent_uninstalled_mode" | "accent_thickness", boolean | number | OverlayStyle | Placement | AccentMode], Settings>("set_setting");
export const getInstalledSize = callable<[number], InstalledSize | null>("get_installed_size");
export const getLibraryDisks = callable<[], Record<string, string>>("get_library_disks");

export const getEstimate = callable<[number, string, number | null], { download: number } | null>("get_estimate");

export type CachedValue = InstalledSize | { download: number } | number | null;
export const getSizeCache = callable<[], Record<string, CachedValue>>("get_size_cache");
export const clearSizeCache = callable<[], void>("clear_size_cache");
export const putSizeCache = callable<[Record<string, CachedValue>], void>("put_size_cache");

export const setStyleColor = callable<[OverlayStyle, ColorRole, string], Settings>("set_style_color");
export const resetStyleColors = callable<[OverlayStyle], Settings>("reset_style_colors");

export const setAccentColor = callable<[OverlayStyle, AccentStatus | "disk", string, string], Settings>("set_accent_color");

export const setAdvancedColors = callable<[OverlayStyle, boolean], Settings>("set_advanced_colors");
