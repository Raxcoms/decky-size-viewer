export function nextStaleIndex<T>(items: readonly T[], start: number, needsRefresh: (item: T) => boolean): number {
  let index = start;
  while (index < items.length && !needsRefresh(items[index])) index++;
  return index;
}
