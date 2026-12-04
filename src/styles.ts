export type OverlayStyle = "classic" | "glass" | "text" | "solid";
export type Placement = "top" | "bottom" | "left" | "right";
export const placementOptions: Placement[] = ["top", "bottom", "left", "right"];

export type ColorRole = "background" | "text" | "accent";
export type StyleColors = Partial<Record<OverlayStyle, Partial<Record<ColorRole, string>>>>;

export const styleOptions: OverlayStyle[] = ["classic", "glass", "text", "solid"];
export const styleDefaults: Record<OverlayStyle, Record<ColorRole, string>> = {
  classic: { background: "hsla(204, 45%, 13%, 0.9)", text: "hsla(0, 0%, 100%, 1)", accent: "hsla(201, 87%, 68%, 1)" },
  glass: { background: "hsla(210, 35%, 22%, 0.65)", text: "hsla(0, 0%, 100%, 1)", accent: "hsla(190, 90%, 75%, 1)" },
  text: { background: "hsla(0, 0%, 0%, 0)", text: "hsla(0, 0%, 100%, 1)", accent: "hsla(0, 0%, 100%, 1)" },
  solid: { background: "hsla(0, 0%, 0%, 1)", text: "hsla(0, 0%, 100%, 1)", accent: "hsla(45, 100%, 55%, 1)" },
};

export function colorsFor(style: OverlayStyle, saved: StyleColors): Record<ColorRole, string> {
  return { ...styleDefaults[style], ...saved[style] };
}

export function colorRoles(style: OverlayStyle): ColorRole[] {
  return style === "text" ? ["text"] : ["background", "text", "accent"];
}

export function colorParts(color: string): [number, number, number, number] {
  const match = /^hsla\(([\d.]+), ([\d.]+)%, ([\d.]+)%, ([\d.]+)\)$/.exec(color);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])] : [0, 0, 100, 1];
}

export function isSidePlacement(position: Placement): boolean {
  return position === "left" || position === "right";
}

export type AccentMode = "dynamic" | "solid" | "hidden";
export type AccentStatus = "installable" | "unavailable" | "unknown";
export type AccentColors = Partial<Record<AccentStatus, string>>;
export interface SteamFolder { strFolderPath?: string; strDriveName?: string; strUserLabel?: string; }
export const accentModes: AccentMode[] = ["dynamic", "solid", "hidden"];
export const accentDefaults: Record<AccentStatus, string> = {
  installable: "hsla(145, 65%, 55%, 1)", unavailable: "hsla(0, 75%, 62%, 1)", unknown: "hsla(0, 0%, 70%, 1)",
};
const diskPalette = ["hsla(201, 87%, 68%, 1)", "hsla(42, 95%, 58%, 1)", "hsla(275, 75%, 72%, 1)", "hsla(170, 65%, 55%, 1)", "hsla(325, 80%, 70%, 1)"];
const normalizePath = (path: string) => path.replace(/^\/var\/home(?=\/|$)/, "/home").replace(/\/$/, "");
export function diskKey(folder: SteamFolder): string { return folder.strDriveName || folder.strFolderPath || ""; }
export function disksFor(folders: SteamFolder[]): { key: string; label: string }[] {
  const disks = new Map<string, string>();
  for (const folder of folders) {
    const key = diskKey(folder);
    if (key && !disks.has(key)) disks.set(key, folder.strUserLabel || key);
  }
  return [...disks].sort(([a], [b]) => a.localeCompare(b)).map(([key, label]) => ({ key, label }));
}
export function folderForLibrary(folders: SteamFolder[], library: string | null | undefined): SteamFolder | undefined {
  return library ? folders.find((folder) => folder.strFolderPath && normalizePath(folder.strFolderPath) === normalizePath(library)) : undefined;
}
export function diskColor(key: string, folders: SteamFolder[], saved: Record<string, string>): string {
  const index = disksFor(folders).findIndex((disk) => disk.key === key);
  return saved[key] || (index < diskPalette.length ? diskPalette[Math.max(index, 0)] : `hsla(${(index * 137 + 201) % 360}, 75%, 65%, 1)`);
}
