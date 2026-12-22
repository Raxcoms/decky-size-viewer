import { createMeasurementVersions, hydrateMeasurement, recordMeasurementFailure } from "./measurementCache";
import { createWorkQueue } from "./workQueue";
import { requiredSpaceUpdate } from "./requiredSpace";
import { createCacheWriter } from "./cacheWriter";
import { appForImage, isLibraryArtwork } from "./steamArtwork";
import { createArtworkCompatibilityCheck, isVisibleArtworkCandidate } from "./artworkCompatibility";
import { shouldProbeLibraryArtwork } from "./artworkRoute";
import { findClassModule, findSP } from "@decky/ui";
import { routerHook } from "@decky/api";
import { CachedValue, getEstimate, getInstalledSize, getSizeCache, InstalledSize, putSizeCache, Settings } from "./api";
import { getLocale, subscribeLocale, t } from "./i18n";
import { isLibraryGridRoute, isLibrarySearchRoute } from "./library";
import { formatSize as formatBytes } from "./size";
import { installStatus, isInstalledLocally, SteamApp } from "./steam";
import { accentDefaults, colorsFor, diskColor, diskKey, folderForLibrary, isSidePlacement } from "./styles";

const attribute = "data-size-viewer";
const cache = new Map<number, { value: InstalledSize | null; time: number }>();
const pending = new Set<number>();
const sizeQueue = createWorkQueue<number>(300);
const artworkCompatibility = createArtworkCompatibilityCheck();
const estimates = new Map<string, { value: { download: number } | null; time: number }>();
const estimatesPending = new Set<string>();
const estimateInputs = new Map<string, number | null>();
const details = new Map<number, number | null>();
const detailChecks = new Map<number, number>();
const detailVersions = new Map<number, number>();
const cacheWriter = createCacheWriter<CachedValue>(putSizeCache, (error) => console.error("Size Viewer could not save cached sizes", error));
const subscriptions = new Map<number, { unregister: () => void; timer: number }>();
let settings: Settings;
let timer: number | undefined;
let poll: number | undefined;
let burst: number | undefined;
let lastPath = "";
let observer: MutationObserver | undefined;
let resizeObserver: ResizeObserver | undefined;
const observedCovers = new Set<Element>();
let documentSeen: Document | undefined;
let active = false;
let generation = 0;
let librarySpace: any[] | undefined;
let refreshingSpace = false;
let assetClasses: Record<string, string> | undefined;
let failOverlay: ((error: unknown) => void) | undefined;
let compatibilityTimer: ReturnType<typeof setTimeout> | undefined;
const measurementListeners = new Set<() => void>();
const measurementVersions = createMeasurementVersions();

export function beginMeasurement(mode: "disk" | "download" | "required", id: number, platform = ""): () => boolean {
  return measurementVersions.begin(`${mode}:${id}:${platform}`);
}

export function snapshotRequiredMeasurement(id: number): () => boolean {
  return measurementVersions.snapshot(`required:${id}:`);
}

export function subscribeMeasurements(listener: () => void): () => void {
  measurementListeners.add(listener);
  return () => { measurementListeners.delete(listener); };
}

export function overlayMeasurements(app: SteamApp) {
  const platform = app.has_native_linux_binaries ? "linux" : "windows";
  return { installed: cache.get(app.appid)?.value, required: details.get(app.appid),
    download: estimates.get(`${app.appid}:${platform}`)?.value };
}

function measurementsChanged(): void { measurementListeners.forEach((listener) => listener()); }

export function applySortMeasurement(app: SteamApp, mode: "disk" | "download" | "required", value: CachedValue): boolean {
  if (!active) return false;
  let changed = false;
  if (mode === "required" && (typeof value === "number" || value === null)) {
    beginMeasurement("required", app.appid);
    detailVersions.set(app.appid, (detailVersions.get(app.appid) || 0) + 1);
    changed = details.get(app.appid) !== value;
    details.set(app.appid, value);
  } else if (mode === "disk" && value !== null && typeof value === "object" && "bytes" in value) {
    changed = JSON.stringify(cache.get(app.appid)?.value) !== JSON.stringify(value);
    cache.set(app.appid, { value, time: Date.now() });
  } else if (mode === "download" && (value === null || typeof value === "object" && "download" in value)) {
    const key = `${app.appid}:${app.has_native_linux_binaries ? "linux" : "windows"}`;
    changed = JSON.stringify(estimates.get(key)?.value) !== JSON.stringify(value);
    estimates.set(key, { value, time: Date.now() });
  }
  const key = mode === "disk" ? `installed:${app.appid}` : mode === "required" ? `required:${app.appid}`
    : `${app.has_native_linux_binaries ? "download-linux" : "download"}:${app.appid}`;
  if (changed) queueCache(key, value);
  if (changed) { measurementsChanged(); schedule(); }
  return true;
}

function formatSize(bytes: number): string { return formatBytes(bytes, getLocale()); }

function queueCache(key: string, value: CachedValue): void {
  cacheWriter.put(key, value);
}

function loadCachedSizes(): void {
  const current = generation;
  void getSizeCache().then((entries) => {
    if (!active || current !== generation) return;
    for (const [key, value] of Object.entries(entries)) {
      const [kind, idText] = key.split(":");
      const id = Number(idText);
      if (!Number.isInteger(id) || id <= 0) continue;
      if (kind === "required" && typeof value === "number" && value > 0 && !details.has(id)) {
        details.set(id, value);
      } else if (kind === "installed" && typeof value === "object" && value && "bytes" in value) {
        hydrateMeasurement(cache, id, value);
      } else if ((kind === "download" || kind === "download-linux") && typeof value === "object" && value && "download" in value) {
        const estimateKey = `${id}:${kind === "download-linux" ? "linux" : "windows"}`;
        hydrateMeasurement(estimates, estimateKey, value);
      }
    }
    measurementsChanged();
    schedule();
  }).catch((error) => console.error("Size Viewer could not load cached sizes", error));
}

function requestDetails(id: number): void {
  const current = generation;
  const apps = (window as any).SteamClient?.Apps;
  const lastCheck = detailChecks.get(id) || 0;
  if (subscriptions.has(id) || Date.now() - lastCheck < 300000 || !apps?.RegisterForAppDetails) return;
  detailChecks.set(id, Date.now());
  try {
    let unavailable = false;
    const version = detailVersions.get(id) || 0;
    const subscription = apps.RegisterForAppDetails(id, (value: any) => {
      if (!active || current !== generation) return;
      const bytes = requiredSpaceUpdate(value?.lDiskSpaceRequiredBytes);
      if (bytes === undefined) return;
      unavailable = bytes === null;
      if (bytes !== null) beginMeasurement("required", id);
      if (bytes !== null && details.get(id) !== bytes) {
        details.set(id, bytes);
        measurementsChanged();
        queueCache(`required:${id}`, bytes);
        schedule();
      }
    });
    if (subscription?.unregister) {
      const timer = window.setTimeout(() => {
        subscription.unregister();
        subscriptions.delete(id);
        if (active && current === generation && unavailable && (detailVersions.get(id) || 0) === version) {
          beginMeasurement("required", id);
          details.set(id, null);
          measurementsChanged();
          queueCache(`required:${id}`, null);
          schedule();
        }
      }, 10000);
      subscriptions.set(id, { unregister: () => subscription.unregister(), timer });
    }
  } catch (error) {
    console.error("Size Viewer could not load app details", error);
  }
}

function requestEstimate(id: number, platform: string, required: number | null): void {
  const current = generation;
  const key = `${id}:${platform}`;
  const cached = estimates.get(key);
  if (estimatesPending.has(key) || (cached && estimateInputs.get(key) === required && Date.now() - cached.time < 300000)) return;
  estimatesPending.add(key);
  estimateInputs.set(key, required);
  const isCurrent = beginMeasurement("download", id, platform);
  getEstimate(id, platform, required).then((value) => {
    if (!active || current !== generation || !isCurrent()) return;
    if (value) {
      estimates.set(key, { value, time: Date.now() });
      measurementsChanged();
      queueCache(`${platform === "linux" ? "download-linux" : "download"}:${id}`, value);
    } else {
      estimates.set(key, { value: null, time: Date.now() });
      measurementsChanged();
      queueCache(`${platform === "linux" ? "download-linux" : "download"}:${id}`, null);
    }
  }).catch((error) => {
    console.error("Size Viewer estimate failed", error);
    if (active && current === generation && isCurrent()) recordMeasurementFailure(estimates, key, Date.now());
  }).finally(() => { if (current === generation) { estimatesPending.delete(key); if (active) schedule(); } });
}

function requestSize(id: number): void {
  const current = generation;
  const entry = cache.get(id);
  if (pending.has(id) || (entry && Date.now() - entry.time < 300000)) return;
  pending.add(id);
  sizeQueue.add(id, async () => {
    const isCurrent = beginMeasurement("disk", id);
    try {
      const value = await getInstalledSize(id);
      if (!active || current !== generation || !isCurrent()) return;
      cache.set(id, { value, time: Date.now() });
      measurementsChanged();
      queueCache(`installed:${id}`, value);
    } catch (error) {
      console.error("Size Viewer storage scan failed", error);
      if (active && current === generation && isCurrent()) recordMeasurementFailure(cache, id, Date.now());
    } finally {
      if (current === generation) { pending.delete(id); if (active) schedule(); }
    }
  }, () => pending.delete(id));
}

function scan(): void {
  if (!active) return;
  const steamWindow = findSP();
  const doc = steamWindow?.document;
  if (!doc) return;
  if (doc !== documentSeen) {
    observer?.disconnect();
    documentSeen?.removeEventListener("scroll", schedule, true);
    resizeObserver?.disconnect();
    observedCovers.clear();
    resizeObserver = new ResizeObserver(() => schedule());
    documentSeen = doc;
    observer = new MutationObserver((records) => {
      if (records.some((record) => {
        const target = record.target.nodeType === 1 ? record.target as Element : record.target.parentElement;
        if (target?.closest(`[${attribute}]`)) return false;
        return record.type !== "childList" || [...record.addedNodes, ...record.removedNodes].some((node) =>
          !(node.nodeType === 1 && (node as Element).hasAttribute(attribute)));
      })) schedule();
    });
    observer.observe(doc.body || doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    doc.addEventListener("scroll", schedule, { capture: true, passive: true });
  }
  const inLibrary = isLibraryGridRoute(window.location.pathname);
  const inSearch = isLibrarySearchRoute(window.location.pathname);
  for (const badge of Array.from(doc.querySelectorAll(`[${attribute}]`))) {
    if ((!inLibrary && !inSearch) || !badge.closest("._TabContentsScroll") || (inSearch && !badge.closest("[role=gridcell]"))) badge.remove();
  }
  for (const cover of observedCovers) { if (!cover.isConnected) { resizeObserver?.unobserve(cover); observedCovers.delete(cover); } }
  if (!inLibrary && !inSearch) {
    artworkCompatibility.reset();
    if (compatibilityTimer !== undefined) clearTimeout(compatibilityTimer);
    compatibilityTimer = undefined;
    sizeQueue.clear();
    return;
  }
  const libraryApps = inSearch ? (window as any).collectionStore?.GetCollection?.("type-games")?.allApps : undefined;
  const libraryIds = Array.isArray(libraryApps) ? new Set(libraryApps.map((app: SteamApp) => app.appid)) : new Set<number>();
  assetClasses ||= findClassModule((module) => Boolean(module?.Container && module?.PortraitImage && module?.ShowDemoBanner && module?.DemoBanner)) as Record<string, string> | undefined;
  const folders = (window as any).installFolderStore?.AllInstallFolders || [];
  const customColors = settings.advanced_colors[settings.style] === true;
  const accentColors = customColors ? settings.style_accent_colors[settings.style] || {} : {};
  const diskColors = customColors ? settings.style_disk_colors[settings.style] || {} : {};
  const colors = colorsFor(settings.style, settings.style_colors, customColors);
  const viewports = new Map<Element, DOMRect>();
  const covers: { root: HTMLElement; app: SteamApp | undefined; visible: boolean; width: number; eligible: boolean }[] = [];
  // Read cover geometry before changing any badges to avoid repeated layout work.
  const probeArtwork = shouldProbeLibraryArtwork(window.location.pathname, inLibrary);
  const artworkCandidates = probeArtwork ? Array.from(doc.querySelectorAll("._TabContentsScroll img, [role=grid] img")).filter(isVisibleArtworkCandidate) : [];
  for (const image of Array.from(doc.querySelectorAll("._TabContentsScroll img"))) {
    const root = image.parentElement;
    if (!root || !isLibraryArtwork(image, assetClasses?.Container)) continue;
    if (!observedCovers.has(root)) { resizeObserver?.observe(root); observedCovers.add(root); }
    const bounds = root.getBoundingClientRect();
    const scroller = root.closest("._TabContentsScroll");
    let viewport = scroller && viewports.get(scroller);
    if (scroller && !viewport) { viewport = scroller.getBoundingClientRect(); viewports.set(scroller, viewport); }
    const visible = bounds.width > 0 && bounds.height > 0 && !!viewport && bounds.bottom > viewport.top && bounds.top < viewport.bottom && bounds.right > viewport.left && bounds.left < viewport.right;
    const app = appForImage(image);
    covers.push({ root, app, visible, width: root.clientWidth, eligible: !inSearch || (!!image.closest("[role=gridcell]") && !!app && libraryIds.has(app.appid)) });
  }
  const recognized = covers.some((cover) => cover.visible && cover.app);
  if (!artworkCompatibility.observe(artworkCandidates.length, recognized ? 1 : 0, Date.now()))
    throw new Error("Steam library artwork could not be identified");
  if (probeArtwork && artworkCandidates.length && !recognized) {
    if (compatibilityTimer === undefined) compatibilityTimer = setTimeout(() => { compatibilityTimer = undefined; schedule(); }, 1000);
  } else if (compatibilityTimer !== undefined) {
    clearTimeout(compatibilityTimer);
    compatibilityTimer = undefined;
  }
  const visibleInstalled = new Set(covers.filter(({ app, visible, eligible }) => visible && eligible && app && isInstalledLocally(app)).map(({ app }) => app!.appid));
  sizeQueue.retain(visibleInstalled);
  for (const { root, app, visible, width, eligible } of covers) {
    let badge = root.querySelector<HTMLElement>(`[${attribute}]`);
    if (!app || !eligible) { badge?.remove(); continue; }
    const lines: { label: string; value: string }[] = [];
    let accentColor = accentColors.unknown || accentDefaults.unknown;
    const installed = isInstalledLocally(app);
    const accentMode = installed ? settings.accent_installed_mode : settings.accent_uninstalled_mode;
    if (installed) {
      if (visible && (settings.installed || settings.disk || accentMode === "dynamic")) requestSize(app.appid);
      const value = cache.get(app.appid)?.value;
      const folder = folderForLibrary(folders, value?.library);
      const key = folder ? diskKey(folder) : "";
      accentColor = key ? diskColor(key, folders, diskColors) : accentColors.unknown || accentDefaults.unknown;
      if (value && settings.installed) lines.push({ label: t(value.incomplete ? "overlayPartial" : "overlayInstalled"), value: formatSize(value.bytes) });
      if (value?.library && settings.disk) {
        const library = value.library;
        lines.push({ label: t("overlayDrive"), value: folder?.strUserLabel || folder?.strDriveName || library });
      }
    } else if (app.appid < 0x80000000) {
      if (visible && (settings.required || settings.download || accentMode === "dynamic")) requestDetails(app.appid);
      const status = installStatus(app, details.get(app.appid) ?? undefined, librarySpace || folders);
      accentColor = accentColors[status] || accentDefaults[status];
      if (settings.required) {
        const value = details.get(app.appid);
        if (value) lines.push({ label: t("overlayRequired"), value: formatSize(value) });
      }
      if (settings.download) {
        const platform = app.has_native_linux_binaries ? "linux" : "windows";
        // Wait for the required size when Steam is still loading it.
        if (visible && (details.has(app.appid) || !subscriptions.has(app.appid))) requestEstimate(app.appid, platform, details.get(app.appid) ?? null);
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
        zIndex: "5", padding: "5px 6px 6px", borderTop: "2px solid #66c0f4",
        background: "linear-gradient(180deg, rgba(18, 35, 48, .94), rgba(18, 35, 48, .76))",
        boxShadow: "0 2px 6px rgba(0, 0, 0, .35)", color: "#fff",
        display: "flex", flexWrap: "wrap", gap: "4px 5px", textShadow: "0 1px 2px #000",
        pointerEvents: "none", overflowWrap: "anywhere",
      });
      root.appendChild(badge);
    }
    const position = inSearch ? settings.landscape_position : settings.portrait_position;
    const side = isSidePlacement(position);
    const scale = Math.max(0.3, width / (inSearch ? 240 : 160));
    const selectedAccent = accentMode === "hidden" ? "0" : `${settings.accent_thickness}px solid ${accentMode === "solid" ? colors.accent : accentColor}`;
    const appearance = JSON.stringify([inSearch, position, settings.style, colors, selectedAccent, scale]);
    if (badge.dataset.layout !== appearance) {
      badge.dataset.layout = appearance;
      const accent = selectedAccent;
      Object.assign(badge.style, {
        top: position === "bottom" ? "auto" : "0", bottom: position === "bottom" ? "0" : "auto",
        left: position === "right" ? "auto" : "0", right: position === "right" ? "0" : "auto",
        width: side ? `calc(8ch + ${13 * scale + (accentMode === "hidden" ? 0 : settings.accent_thickness)}px)` : "100%", maxWidth: side ? "60%" : "100%", height: side ? "100%" : "auto",
        fontSize: `${11 * scale}px`, fontWeight: "700",
        padding: side ? `${3 * scale}px ${6 * scale}px` : `${5 * scale}px ${6 * scale}px ${6 * scale}px`,
        borderTop: position === "top" ? accent : "0", borderBottom: position === "bottom" ? accent : "0",
        borderLeft: position === "left" ? accent : "0", borderRight: position === "right" ? accent : "0",
        flexDirection: side ? "column" : "row", flexWrap: side ? "nowrap" : "wrap",
        justifyContent: side ? "center" : "normal", gap: side ? `${10 * scale}px` : `${4 * scale}px ${5 * scale}px`,
        textAlign: position === "right" ? "right" : "left",
        background: settings.style === "text" ? "transparent" : colors.background,
        color: colors.text,
        backdropFilter: settings.style === "glass" ? "blur(6px)" : "none",
        borderRadius: "0",
        boxShadow: settings.style === "text" ? "none" : settings.style === "glass" ? "0 2px 8px rgba(0,0,0,.25)" : "0 2px 6px rgba(0,0,0,.35)",
      });
    }
    const content = JSON.stringify([position, colors.text, lines, scale]);
    if (badge.dataset.content !== content) {
      badge.dataset.content = content;
      badge.replaceChildren(...lines.map(({ label, value }) => {
        const item = doc.createElement("div");
        Object.assign(item.style, { flex: side ? "0 1 auto" : "1 1 max-content", minWidth: "0", maxWidth: "100%" });
        const caption = doc.createElement("div");
        const amount = doc.createElement("div");
        Object.assign(caption.style, { fontSize: `${9 * scale}px`, fontWeight: "500", lineHeight: "1.2", color: colors.text, opacity: "0.75", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" });
        Object.assign(amount.style, { fontSize: `${11 * scale}px`, fontWeight: "700", lineHeight: "1.25", color: colors.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" });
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
  timer = window.setTimeout(() => {
    timer = undefined;
    try { scan(); } catch (error) { failOverlay?.(error); }
  }, 250);
}

function refreshLibrarySpace(): void {
  const current = generation;
  const api = (window as any).SteamClient?.InstallFolder;
  if (refreshingSpace || !api?.GetInstallFolders) return;
  refreshingSpace = true;
  void Promise.resolve().then(() => api.GetInstallFolders()).then((folders) => {
    if (active && current === generation && Array.isArray(folders)) { librarySpace = folders; schedule(); }
  }).catch((error) => console.error("Size Viewer could not refresh library space", error))
    .finally(() => { if (current === generation) refreshingSpace = false; });
}

export function updateSettings(value: Settings): void { settings = value; schedule(); }
export function startOverlay(initial: Settings, onFailure: (error: unknown) => void): () => void {
  settings = initial;
  generation++;
  active = true;
  let unsubscribeLocale = () => {};
  let libraryPatch: ReturnType<typeof routerHook.addPatch> | undefined;
  let searchPatch: ReturnType<typeof routerHook.addPatch> | undefined;
  const cleanup = (operation: () => void) => { try { operation(); } catch (error) { console.error(error); } };
  const stop = () => {
    if (!active) return;
    active = false;
    generation++;
    cleanup(() => sizeQueue.clear());
    pending.clear();
    estimatesPending.clear();
    refreshingSpace = false;
    librarySpace = undefined;
    cleanup(unsubscribeLocale);
    if (libraryPatch) cleanup(() => routerHook.removePatch("/library", libraryPatch!));
    if (searchPatch) cleanup(() => routerHook.removePatch("/search", searchPatch!));
    cleanup(() => cacheWriter.stop());
    cleanup(() => observer?.disconnect());
    cleanup(() => documentSeen?.removeEventListener("scroll", schedule, true));
    cleanup(() => resizeObserver?.disconnect());
    resizeObserver = undefined;
    observedCovers.clear();
    cleanup(() => { documentSeen?.querySelectorAll(`[${attribute}]`).forEach((badge) => badge.remove()); });
    subscriptions.forEach((subscription) => { window.clearTimeout(subscription.timer); cleanup(subscription.unregister); });
    subscriptions.clear();
    details.clear();
    detailChecks.clear();
    detailVersions.clear();
    cache.clear();
    estimates.clear();
    estimateInputs.clear();
    observer = undefined;
    documentSeen = undefined;
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
    if (poll !== undefined) window.clearInterval(poll);
    poll = undefined;
    if (burst !== undefined) window.clearInterval(burst);
    burst = undefined;
    lastPath = "";
    artworkCompatibility.reset();
    if (compatibilityTimer !== undefined) clearTimeout(compatibilityTimer);
    compatibilityTimer = undefined;
    failOverlay = undefined;
  };
  failOverlay = (error) => { try { stop(); } finally { onFailure(error); } };
  try {
    cacheWriter.start();
    unsubscribeLocale = subscribeLocale(schedule);
    libraryPatch = routerHook.addPatch("/library", (props) => { schedule(); return props; });
    searchPatch = routerHook.addPatch("/search", (props) => { schedule(); return props; });
    loadCachedSizes();
    refreshLibrarySpace();
    schedule();
    let lastRefresh = Date.now();
    poll = window.setInterval(() => {
      try {
        if (Date.now() - lastRefresh >= 30000) { lastRefresh = Date.now(); refreshLibrarySpace(); schedule(); }
        const path = window.location.pathname;
        if (path !== lastPath || !documentSeen) {
          if (path !== lastPath) artworkCompatibility.reset();
          lastPath = path;
          sizeQueue.clear();
          if (burst !== undefined) window.clearInterval(burst);
          let attempts = 0;
          schedule();
          burst = window.setInterval(() => {
            schedule();
            if (++attempts >= 10 && burst !== undefined) { window.clearInterval(burst); burst = undefined; }
          }, 500);
        }
      } catch (error) { failOverlay?.(error); }
    }, 500);
  } catch (error) { failOverlay(error); }
  return stop;
}
