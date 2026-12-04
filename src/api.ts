import { callable } from "@decky/api";

export interface Settings {
  installed: boolean;
  disk: boolean;
  required: boolean;
  download: boolean;
}
export interface InstalledSize {
  bytes: number;
  library: string | null;
  incomplete: boolean;
}
export const defaults: Settings = { installed: true, disk: true, required: true, download: true };
export const getSettings = callable<[], Settings>("get_settings");
export const setSetting = callable<[keyof Settings, boolean], Settings>("set_setting");
export const getInstalledSize = callable<[number], InstalledSize | null>("get_installed_size");

export const getEstimate = callable<[number, string], { download: number } | null>("get_estimate");

export type CachedValue = InstalledSize | { download: number } | number;
export const getSizeCache = callable<[], Record<string, CachedValue>>("get_size_cache");
export const putSizeCache = callable<[Record<string, CachedValue>], void>("put_size_cache");
