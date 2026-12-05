export type LibrarySort = "download" | "required" | "disk";

export interface SortableGame {
  appid: number;
  name: string;
  installed: boolean;
  download?: number;
  required?: number;
  installedBytes?: number;
  library?: string | null;
  incomplete?: boolean;
}

export function preferLive<T>(live: T | null | undefined, cached: T | null | undefined): T | null | undefined {
  return live === undefined ? cached : live;
}

export function customSectionProps<T extends { eSortBy?: unknown; childSections: unknown }>(props: T, childSections: T["childSections"]): T {
  // An unsupported sort hides native labels without applying alphabetical navigation.
  return { ...props, childSections, eSortBy: 0 };
}

export interface GameSection {
  key: string;
  games: SortableGame[];
}

export function createSectionLabels() {
  const assigned = new Map<string, { label: string; provisional: boolean }>();
  const used = new Set<string>();
  return (sections: readonly { key: string; label: string; provisional?: boolean }[]): string[] => sections.map(({ key, label, provisional = false }) => {
    const existing = assigned.get(key);
    if (existing && (!existing.provisional || provisional)) return existing.label;
    if (existing) used.delete(existing.label);
    let result = label;
    let suffix = 2;
    while (used.has(result)) result = `${label} (${suffix++})`;
    assigned.set(key, { label: result, provisional });
    used.add(result);
    return result;
  });
}

function compareName(a: SortableGame, b: SortableGame): number {
  return a.name.localeCompare(b.name) || a.appid - b.appid;
}

function sortSize(game: SortableGame, field: "download" | "required" | "installedBytes"): number | undefined {
  return field === "download" ? game.download ?? game.required : game[field];
}

function compareSize(a: SortableGame, b: SortableGame, field: "download" | "required" | "installedBytes"): number {
  const first = sortSize(a, field);
  const second = sortSize(b, field);
  if (first === undefined) return second === undefined ? compareName(a, b) : 1;
  if (second === undefined) return -1;
  return second - first || compareName(a, b);
}

function sizeGroup(bytes: number): string {
  const gib = bytes / 1024 ** 3;
  const upper = gib <= 1 ? 1 : gib <= 2 ? 2 : gib <= 5 ? 5 : gib <= 10 ? 10 : gib <= 90 ? Math.ceil(gib / 10) * 10 : 90 + Math.ceil((gib - 90) / 20) * 20;
  return `size:${upper}`;
}

export function groupGames(games: readonly SortableGame[], sort: LibrarySort): GameSection[] {
  const groups = new Map<string, SortableGame[]>();
  for (const game of games) {
    let key: string;
    if (sort === "disk") {
      key = !game.installed ? "uninstalled" : game.library ? `disk:${game.library}` : "unknown";
    } else {
      const bytes = sortSize(game, sort);
      key = game.installed ? "installed" : bytes === undefined || !Number.isFinite(bytes) || bytes < 0 ? "unknown" : sizeGroup(bytes);
    }
    const group = groups.get(key) || [];
    group.push(game);
    groups.set(key, group);
  }
  const keys = sort === "disk"
    ? [...groups.keys()].filter((key) => key.startsWith("disk:")).sort((a, b) => a.localeCompare(b)).concat(["unknown", "uninstalled"])
    : [...groups.keys()].filter((key) => key.startsWith("size:")).sort((a, b) => Number(b.slice(5)) - Number(a.slice(5))).concat(["unknown", "installed"]);
  const field = sort === "disk" ? "installedBytes" : sort;
  return keys.filter((key) => groups.has(key)).map((key) => ({ key, games: groups.get(key)!.sort((a, b) => compareSize(a, b, field)) }));
}
