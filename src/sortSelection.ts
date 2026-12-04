export function restoredCustomSort<T extends string>(saved: T | undefined, previousNative: string | null, currentNative: string | null): T | undefined {
  return previousNative !== null && currentNative !== null && previousNative !== currentNative ? undefined : saved;
}

export function nativeSortValue(value: string | null): string | null {
  try {
    const sort = value ? JSON.parse(value)?.eSortBy : undefined;
    return typeof sort === "number" && Number.isFinite(sort) ? String(sort) : null;
  } catch { return null; }
}
