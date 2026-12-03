import { findClassModule, findSP } from "@decky/ui";
import { getEstimate, getInstalledSize, InstalledSize, Settings } from "./api";
import { getLocale, subscribeLocale, t } from "./i18n";
import { isLibraryGridRoute } from "./library";

const attribute = "data-size-viewer";
const cache = new Map<number, { value: InstalledSize | null; time: number }>();
const pending = new Set<number>();
const estimates = new Map<string, { value: { download: number } | null; time: number }>();
const estimatesPending = new Set<string>();
const details = new Map<number, number | null>();
const subscriptions = new Map<number, { unregister: () => void; timer: number }>();
let settings: Settings;
let timer: number | undefined;
let poll: number | undefined;
let observer: MutationObserver | undefined;
let documentSeen: Document | undefined;
let active = false;
let assetClasses: Record<string, string> | undefined;

function formatSize(bytes: number): string {
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let index = 0;
  while (bytes >= 1024 && index < units.length - 1) { bytes /= 1024; index++; }
  return `${new Intl.NumberFormat(getLocale(), { minimumFractionDigits: index ? 1 : 0, maximumFractionDigits: index ? 1 : 0 }).format(bytes)} ${units[index]}`;
}

function appForImage(image: Element): { appid: number; installed?: boolean; has_native_linux_binaries?: boolean } | undefined {
  const key = Object.keys(image).find((item) => item.startsWith("__reactFiber"));
  let fiber = key ? (image as any)[key] : undefined;
  while (fiber) {
    const app = fiber.memoizedProps?.app;
    if (Number.isInteger(app?.appid) && app.appid > 0) return app;
    fiber = fiber.return;
  }
  return undefined;
}

function requestDetails(id: number): void {
  const apps = (window as any).SteamClient?.Apps;
  if (details.has(id) || subscriptions.has(id) || !apps?.RegisterForAppDetails) return;
  details.set(id, null);
  try {
    const subscription = apps.RegisterForAppDetails(id, (value: any) => {
      if (!active) return;
      const bytes = Number(value?.lDiskSpaceRequiredBytes);
      if (Number.isFinite(bytes) && bytes > 0) details.set(id, bytes);
      schedule();
    });
    if (subscription?.unregister) {
      const timer = window.setTimeout(() => {
        subscription.unregister();
        subscriptions.delete(id);
      }, 10000);
      subscriptions.set(id, { unregister: () => subscription.unregister(), timer });
    }
  } catch (error) {
    console.error("Size Viewer could not load app details", error);
  }
}

function requestEstimate(id: number, platform: string): void {
  const key = `${id}:${platform}`;
  const cached = estimates.get(key);
  if (estimatesPending.has(key) || (cached && Date.now() - cached.time < 300000)) return;
  estimatesPending.add(key);
  getEstimate(id, platform).then((value) => {
    if (active) estimates.set(key, { value, time: Date.now() });
  }).catch((error) => console.error("Size Viewer estimate failed", error))
    .finally(() => { estimatesPending.delete(key); if (active) schedule(); });
}

function requestSize(id: number): void {
  const entry = cache.get(id);
  if (pending.has(id) || (entry && Date.now() - entry.time < 300000)) return;
  pending.add(id);
  getInstalledSize(id).then((value) => {
    if (active) cache.set(id, { value, time: Date.now() });
  }).catch((error) => console.error("Size Viewer storage scan failed", error))
    .finally(() => { pending.delete(id); if (active) schedule(); });
}

function scan(): void {
  if (!active) return;
  const steamWindow = findSP();
  const doc = steamWindow?.document;
  if (!doc) return;
  if (doc !== documentSeen) {
    observer?.disconnect();
    documentSeen = doc;
    observer = new MutationObserver(() => schedule());
    observer.observe(doc.body || doc.documentElement, { childList: true, subtree: true });
  }
  const inLibrary = isLibraryGridRoute(window.location.pathname);
  for (const badge of Array.from(doc.querySelectorAll(`[${attribute}]`))) {
    if (!inLibrary || !badge.closest("._TabContentsScroll")) badge.remove();
  }
  if (!inLibrary) return;
  assetClasses ||= findClassModule((module) => Boolean(module?.Container && module?.PortraitImage && module?.ShowDemoBanner && module?.DemoBanner)) as Record<string, string> | undefined;
  for (const image of Array.from(doc.querySelectorAll("._TabContentsScroll img"))) {
    const root = image.parentElement;
    const steamArtwork = image.matches("img[src*='/library_capsule.jpg'], img[src*='/library_600x900.jpg']");
    if (!root || !(steamArtwork || (assetClasses?.Container && root.classList.contains(assetClasses.Container)))) continue;
    const app = appForImage(image);
    let badge = root.querySelector<HTMLElement>(`[${attribute}]`);
    if (!app) { badge?.remove(); continue; }
    const lines: { label: string; value: string }[] = [];
    if (app.installed) {
      if (settings.installed || settings.disk) requestSize(app.appid);
      const value = cache.get(app.appid)?.value;
      if (value && settings.installed) lines.push({ label: t(value.incomplete ? "overlayPartial" : "overlayInstalled"), value: formatSize(value.bytes) });
      if (value?.library && settings.disk) {
        const library = value.library;
        const folders = (window as any).installFolderStore?.AllInstallFolders || [];
        const folder = folders.find((item: any) => item.strFolderPath?.replace(/\/$/, "") === library.replace(/\/$/, ""));
        lines.push({ label: t("overlayDrive"), value: folder?.strUserLabel || folder?.strDriveName || library });
      }
    } else if (app.appid < 0x80000000) {
      if (settings.required) {
        requestDetails(app.appid);
        const value = details.get(app.appid);
        if (value) lines.push({ label: t("overlayRequired"), value: formatSize(value) });
      }
      if (settings.download) {
        const platform = app.has_native_linux_binaries ? "linux" : "windows";
        requestEstimate(app.appid, platform);
        const estimate = estimates.get(`${app.appid}:${platform}`)?.value;
        if (estimate) lines.push({ label: t("overlayDownload"), value: `~${formatSize(estimate.download)}` });
      }
    }
    if (!lines.length) { badge?.remove(); continue; }
    if (!badge) {
      badge = doc.createElement("div");
      badge.setAttribute(attribute, "");
      Object.assign(badge.style, {
        position: "absolute", top: "0", left: "0", width: "100%", boxSizing: "border-box",
        zIndex: "5", padding: "5px 7px 6px", borderTop: "2px solid #66c0f4",
        background: "linear-gradient(180deg, rgba(18, 35, 48, .94), rgba(18, 35, 48, .76))",
        boxShadow: "0 2px 6px rgba(0, 0, 0, .35)", color: "#fff",
        display: "flex", flexWrap: "wrap", gap: "4px 8px", textShadow: "0 1px 2px #000",
        pointerEvents: "none", overflowWrap: "anywhere",
      });
      root.appendChild(badge);
    }
    const content = JSON.stringify(lines);
    if (badge.dataset.content !== content) {
      badge.dataset.content = content;
      badge.replaceChildren(...lines.map(({ label, value }) => {
        const item = doc.createElement("div");
        Object.assign(item.style, { flex: "1 1 max-content", minWidth: "0", maxWidth: "100%" });
        const caption = doc.createElement("div");
        const amount = doc.createElement("div");
        Object.assign(caption.style, { fontSize: "9px", fontWeight: "500", lineHeight: "1.2", color: "#b8d4e5" });
        Object.assign(amount.style, { fontSize: "12px", fontWeight: "700", lineHeight: "1.25", color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" });
        caption.textContent = label;
        amount.textContent = value;
        amount.title = value;
        item.append(caption, amount);
        return item;
      }));
    }
  }
}

function schedule(): void {
  if (timer !== undefined || !active) return;
  timer = window.setTimeout(() => { timer = undefined; scan(); }, 100);
}

export function updateSettings(value: Settings): void { settings = value; schedule(); }
export function startOverlay(initial: Settings): () => void {
  settings = initial;
  active = true;
  const unsubscribeLocale = subscribeLocale(schedule);
  schedule();
  poll = window.setInterval(schedule, 5000);
  return () => {
    active = false;
    unsubscribeLocale();
    observer?.disconnect();
    documentSeen?.querySelectorAll(`[${attribute}]`).forEach((badge) => badge.remove());
    subscriptions.forEach((subscription) => { window.clearTimeout(subscription.timer); subscription.unregister(); });
    subscriptions.clear();
    details.clear();
    cache.clear();
    estimates.clear();
    observer = undefined;
    documentSeen = undefined;
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
    if (poll !== undefined) window.clearInterval(poll);
  };
}
