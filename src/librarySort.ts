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
  // Steam otherwise shows cover labels from the previously selected native sort.
  return { ...props, childSections, eSortBy: undefined };
}

export interface GameSection {
  key: string;
  games: SortableGame[];
}

function compareName(a: SortableGame, b: SortableGame): number {
  return a.name.localeCompare(b.name) || a.appid - b.appid;
}

function compareSize(a: SortableGame, b: SortableGame, field: "download" | "required" | "installedBytes"): number {
  const first = a[field];
  const second = b[field];
  if (first === undefined) return second === undefined ? compareName(a, b) : 1;
  if (second === undefined) return -1;
  return second - first || compareName(a, b);
}

export function groupGames(games: readonly SortableGame[], sort: LibrarySort): GameSection[] {
  const groups = new Map<string, SortableGame[]>();
  for (const game of games) {
    let key: string;
    if (sort === "disk") {
      key = !game.installed ? "uninstalled" : game.library ? `disk:${game.library}` : "unknown";
    } else {
      const bytes = game[sort];
      key = game.installed ? "installed" : bytes === undefined ? "unknown" : bytes > 100 * 1024 ** 3 ? "over100" : bytes > 50 * 1024 ** 3 ? "over50" : bytes > 20 * 1024 ** 3 ? "over20" : "under20";
    }
    const group = groups.get(key) || [];
    group.push(game);
    groups.set(key, group);
  }
  const keys = sort === "disk"
    ? [...groups.keys()].filter((key) => key.startsWith("disk:")).sort((a, b) => a.localeCompare(b)).concat(["unknown", "uninstalled"])
    : ["over100", "over50", "over20", "under20", "unknown", "installed"];
  const field = sort === "disk" ? "installedBytes" : sort;
  return keys.filter((key) => groups.has(key)).map((key) => ({ key, games: groups.get(key)!.sort((a, b) => compareSize(a, b, field)) }));
}
