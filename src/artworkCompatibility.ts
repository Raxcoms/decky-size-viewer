export function isVisibleArtworkCandidate(image: Element): boolean {
  const bounds = image.getBoundingClientRect();
  if (bounds.width < 60 || bounds.height < 60 || bounds.width / bounds.height < 0.4 || bounds.width / bounds.height > 2.5) return false;
  const container = image.closest("._TabContentsScroll") || image.closest("[role=grid]");
  if (!container) return false;
  const viewport = container.getBoundingClientRect();
  return bounds.bottom > viewport.top && bounds.top < viewport.bottom && bounds.right > viewport.left && bounds.left < viewport.right;
}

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
