export function createArtworkCompatibilityCheck(graceMs = 10000) {
  let missingSince: number | undefined;
  return {
    observe(candidateCount: number, recognizedCount: number, now: number): boolean {
      if (!candidateCount || recognizedCount) { missingSince = undefined; return true; }
      missingSince ??= now;
      return now - missingSince < graceMs;
    },
    reset() { missingSince = undefined; },
  };
}
