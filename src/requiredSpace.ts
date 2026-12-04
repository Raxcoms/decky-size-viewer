// A missing field can be a partial update; zero is Steam's unavailable value.
export function requiredSpaceUpdate(value: unknown): number | null | undefined {
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d+$/.test(value))) return undefined;
  const bytes = Number(value);
  if (!Number.isSafeInteger(bytes) || bytes < 0) return undefined;
  return bytes === 0 ? null : bytes;
}
