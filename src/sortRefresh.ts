export function createSortFreshness(interval = 5 * 60 * 1000) {
  const checked = new Map<string, number>();
  return {
    needsRefresh(key: string, now: number): boolean {
      const last = checked.get(key);
      return last === undefined || now - last >= interval;
    },
    mark(key: string, now: number) { checked.set(key, now); },
    nextDelay(keys: readonly string[], now: number): number | undefined {
      if (!keys.length) return undefined;
      return Math.max(0, Math.min(...keys.map((key) => (checked.get(key) ?? now - interval) + interval)) - now);
    },
  };
}
