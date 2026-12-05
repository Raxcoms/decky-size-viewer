export type OverlayStyle = "classic" | "glass" | "text";
export type Placement = "top" | "bottom" | "left" | "right";
export const placementOptions: Placement[] = ["top", "bottom", "left", "right"];

export type ColorRole = "background" | "text" | "accent";
export type StyleColors = Partial<Record<OverlayStyle, Partial<Record<ColorRole, string>>>>;

export const styleOptions: OverlayStyle[] = ["classic", "glass", "text"];
export const styleDefaults: Record<OverlayStyle, Record<ColorRole, string>> = {
  classic: { background: "hsla(204, 45%, 13%, 0.9)", text: "hsla(0, 0%, 100%, 1)", accent: "hsla(201, 87%, 68%, 1)" },
  glass: { background: "hsla(210, 35%, 22%, 0.65)", text: "hsla(0, 0%, 100%, 1)", accent: "hsla(190, 90%, 75%, 1)" },
  text: { background: "hsla(0, 0%, 0%, 0)", text: "hsla(0, 0%, 100%, 1)", accent: "hsla(0, 0%, 100%, 1)" },
};

export function colorsFor(style: OverlayStyle, saved: StyleColors, enabled = true): Record<ColorRole, string> {
  return { ...styleDefaults[style], ...(enabled ? saved[style] : undefined) };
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
export function libraryDiskLabel(folder: SteamFolder | undefined, internalLabel: string): string | undefined {
  if (!folder) return undefined;
  if (folder.strUserLabel) return folder.strUserLabel;
  if (folder.strFolderPath && /^\/home\/[^/]+\/\.local\/share\/Steam\/?$/.test(normalizePath(folder.strFolderPath))) return internalLabel;
  const drive = folder.strDriveName;
  return drive && !drive.includes("/") && !drive.includes("\\") ? drive : undefined;
}
export function librarySortPath(folders: SteamFolder[], library: string | null | undefined, disks: Record<string, string> = {}): string | null {
  const path = folderForLibrary(folders, library)?.strFolderPath || library;
  if (!path) return null;
  const normalized = normalizePath(path);
  const disk = Object.entries(disks).find(([key]) => normalizePath(key) === normalized)?.[1];
  return normalizePath(disk || path);
}
export function diskColor(key: string, _folders: SteamFolder[], saved: Record<string, string>): string {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619);
  const hue = (hash >>> 0) / 0x100000000 * 360;
  return saved[key] || `hsla(${hue.toFixed(2)}, 85%, 65%, 1)`;
}
