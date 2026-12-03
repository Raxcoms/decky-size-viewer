export interface SteamApp {
  appid: number;
  local_per_client_data?: { installed?: boolean };
  has_native_linux_binaries?: boolean;
}

export function isInstalledLocally(app: SteamApp): boolean {
  return app.local_per_client_data?.installed === true;
}
