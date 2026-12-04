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

export function installStatus(app: SteamApp): "installable" | "unavailable" | "unknown" {
  if (app.BIsUnreleased?.() || app.BIsAppBlocked?.()) return "unavailable";
  return app.display_status === 9 ? "installable" : "unknown";
}
