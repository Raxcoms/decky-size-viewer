export const sortRefreshInterval = 5 * 60 * 1000;

export function needsSortRefresh(lastCheck: number | undefined, now: number): boolean {
  return lastCheck === undefined || now - lastCheck >= sortRefreshInterval;
}
