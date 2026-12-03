export function formatSize(bytes: number, locale: string): string {
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let index = 0;
  while (index < units.length - 1 && (bytes >= 1024 || (index === 2 && bytes > 1000))) {
    bytes /= 1024;
    index++;
  }
  const digits = index ? 1 : 0;
  return `${new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(bytes)} ${units[index]}`;
}
