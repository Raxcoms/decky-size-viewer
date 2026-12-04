export interface SteamApp {
  appid: number;
  local_per_client_data?: { installed?: boolean };
  has_native_linux_binaries?: boolean;
  display_status?: number;
  BIsUnreleased?: () => boolean;
  BIsAppBlocked?: () => boolean;
}

export function isInstalledLocally(app: SteamApp): boolean {
  return app.local_per_client_data?.installed === true;
}

export interface LibrarySpace {
  bIsMounted?: boolean;
  nFreeSpace?: number;
}

export function installStatus(app: SteamApp, required: number | undefined, folders: LibrarySpace[]): "installable" | "unavailable" | "unknown" {
  if (app.BIsUnreleased?.() || app.BIsAppBlocked?.()) return "unavailable";
  if (app.display_status !== 9 || !Number.isFinite(required) || !required || required <= 0) return "unknown";
  const mounted = folders.filter((folder) => folder.bIsMounted !== false);
  const known = mounted.filter((folder) => Number.isFinite(folder.nFreeSpace) && folder.nFreeSpace! >= 0);
  if (known.some((folder) => folder.nFreeSpace! >= required)) return "installable";
  return known.length && known.length === mounted.length ? "unavailable" : "unknown";
}
