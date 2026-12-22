import { LibrarySort, SortableGame, preferLive } from "./librarySort";
import { getEstimate, getInstalledSize, getSizeCache, putSizeCache, CachedValue } from "./api";
import { createCacheWriter } from "./cacheWriter";
import { requiredSpaceUpdate } from "./requiredSpace";
import { createSortFreshness } from "./sortRefresh";
import { nextStaleIndex } from "./sortScheduler";
import { isInstalledLocally, SteamApp } from "./steam";
import { applySortMeasurement, beginMeasurement, overlayMeasurements, snapshotRequiredMeasurement, subscribeMeasurements } from "./overlay";

export interface LibraryApp extends SteamApp { display_name?: string }

export function createSortData(onChange: () => void, onFailure: (error: unknown) => void) {
  const values = new Map<string, CachedValue>();
  const freshness = createSortFreshness();
  const unavailableRequired = new Set<number>();
  const invalidatedRequired = new Set<number>();
  const writer = createCacheWriter<CachedValue>(putSizeCache, console.error, 5000);
  let generation = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let activeSubscription: { unregister: () => void } | undefined;
  let cancelDetails: (() => void) | undefined;
  let jobKey = "";
  let owner = 0;
  let active = true;
  const unsubscribe = subscribeMeasurements(() => {
    for (const id of unavailableRequired) {
      if (typeof overlayMeasurements({ appid: id }).required === "number") {
        unavailableRequired.delete(id);
        invalidatedRequired.delete(id);
      }
    }
    onChange();
  });
  writer.start();
  void getSizeCache().then((entries) => {
    if (!active) return;
    for (const [key, value] of Object.entries(entries)) if (!values.has(key)) values.set(key, value);
    onChange();
  }).catch(console.error);

  const keyFor = (app: LibraryApp, mode: LibrarySort) => mode === "disk" ? `installed:${app.appid}`
    : mode === "required" ? `required:${app.appid}` : `${app.has_native_linux_binaries ? "download-linux" : "download"}:${app.appid}`;
  const record = (key: string, value: CachedValue, persist: boolean) => {
    if (values.has(key) && JSON.stringify(values.get(key)) === JSON.stringify(value)) return;
    values.set(key, value);
    if (persist) writer.put(key, value);
    onChange();
  };
  const clear = () => {
    generation++;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    cancelDetails?.();
    try { activeSubscription?.unregister?.(); } catch (error) { console.error(error); }
    activeSubscription = undefined;
    jobKey = "";
  };
  const required = (app: LibraryApp) => new Promise<number | null | undefined>((resolve) => {
    let done = false;
    let unavailable = false;
    const finish = (value: number | null | undefined) => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      try { activeSubscription?.unregister?.(); } catch (error) { console.error(error); }
      activeSubscription = undefined;
      cancelDetails = undefined;
      resolve(value);
    };
    const timeout = setTimeout(() => finish(unavailable ? null : undefined), 10000);
    cancelDetails = () => finish(undefined);
    const api = (window as any).SteamClient?.Apps;
    if (typeof api?.RegisterForAppDetails !== "function") {
      onFailure(new Error("Steam app details are unavailable"));
      return finish(null);
    }
    try {
      activeSubscription = api.RegisterForAppDetails(app.appid, (detail: any) => {
        const size = requiredSpaceUpdate(detail?.lDiskSpaceRequiredBytes);
        if (size === null) {
          unavailable = true;
        } else if (size !== undefined) {
          unavailable = false;
          finish(size);
        }
      });
      if (done) { try { activeSubscription?.unregister?.(); } catch (error) { console.error(error); } activeSubscription = undefined; }
      else if (typeof activeSubscription?.unregister !== "function") {
        onFailure(new Error("Steam app details subscription is unavailable"));
        finish(null);
      }
    } catch (error) { onFailure(error); finish(null); }
  });
  const refreshRequired = async (app: LibraryApp, token: number): Promise<number | null> => {
    const known = game(app).required;
    if (known !== undefined) return known;
    const isCurrent = snapshotRequiredMeasurement(app.appid);
    const value = await required(app);
    if (!active || token !== generation || !isCurrent() || value === undefined) return game(app).required ?? null;
    const shared = applySortMeasurement(app, "required", value);
    record(keyFor(app, "required"), value, !shared);
    if (value === null) { unavailableRequired.add(app.appid); invalidatedRequired.add(app.appid); }
    else { unavailableRequired.delete(app.appid); invalidatedRequired.delete(app.appid); }
    return value;
  };
  const start = (apps: readonly LibraryApp[], mode: LibrarySort | undefined) => {
    if (!mode || !active) { owner++; clear(); return () => {}; }
    const candidates = apps.filter((app) => mode === "disk" ? isInstalledLocally(app) : !isInstalledLocally(app) && app.appid < 0x80000000);
    const nextKey = `${mode}:${candidates.map((app) => app.appid).join(",")}`;
    const known = (app: LibraryApp) => {
      const live = overlayMeasurements(app);
      const value = mode === "disk" ? live.installed : mode === "download" ? live.download : live.required;
      return value != null || values.get(keyFor(app, mode)) != null;
    };
    candidates.sort((a, b) => Number(known(a)) - Number(known(b)));
    const currentOwner = ++owner;
    if (jobKey === nextKey) return () => { if (owner === currentOwner && jobKey === nextKey) clear(); };
    clear();
    jobKey = nextKey;
    const token = generation;
    let index = 0;
    const next = () => {
      if (!active || token !== generation) return;
      index = nextStaleIndex(candidates, index, (app) => freshness.needsRefresh(keyFor(app, mode), Date.now()));
      if (index >= candidates.length) {
        const delay = freshness.nextDelay(candidates.map((app) => keyFor(app, mode)), Date.now());
        if (delay !== undefined) timer = setTimeout(() => { timer = undefined; index = 0; next(); }, delay);
        return;
      }
      timer = setTimeout(async () => {
        timer = undefined;
        const app = candidates[index++];
        const key = keyFor(app, mode);
        const requiredSize = mode === "download" ? await refreshRequired(app, token) : null;
        if (!active || token !== generation) return;
        const isCurrent = mode === "required" ? snapshotRequiredMeasurement(app.appid) : beginMeasurement(mode, app.appid, mode === "download" ? (app.has_native_linux_binaries ? "linux" : "windows") : "");
        try {
          const value = mode === "disk" ? await getInstalledSize(app.appid)
            : mode === "download" ? await getEstimate(app.appid, app.has_native_linux_binaries ? "linux" : "windows", requiredSize)
              : await required(app);
          if (active && token === generation && isCurrent()) {
            freshness.mark(key, Date.now());
            if (value !== undefined && (value !== null || mode !== "disk")) {
              const invalidate = mode === "required" && value === null;
              if (mode === "required" && !invalidate) {
                unavailableRequired.delete(app.appid);
                invalidatedRequired.delete(app.appid);
              }
              const shared = applySortMeasurement(app, mode, value);
              record(key, value, !shared);
              if (invalidate) { unavailableRequired.add(app.appid); invalidatedRequired.add(app.appid); }
            }
          }
        } catch (error) {
          if (active && token === generation) freshness.mark(key, Date.now());
          console.error("Size Viewer could not refresh sort data", error);
        }
        next();
      }, 500);
    };
    next();
    return () => { if (owner === currentOwner && jobKey === nextKey) clear(); };
  };
  const game = (app: LibraryApp): SortableGame => {
    const installed = isInstalledLocally(app);
    const live = overlayMeasurements(app);
    const size = preferLive(live.installed, values.get(`installed:${app.appid}`));
    const download = preferLive(live.download, values.get(keyFor(app, "download")));
    const required = invalidatedRequired.has(app.appid) ? null : preferLive(live.required, values.get(`required:${app.appid}`));
    return { appid: app.appid, name: app.display_name || "", installed,
      installedBytes: size && typeof size === "object" && "bytes" in size ? size.bytes : undefined,
      library: size && typeof size === "object" && "library" in size ? size.library : null,
      incomplete: !!(size && typeof size === "object" && "incomplete" in size && size.incomplete),
      download: download && typeof download === "object" && "download" in download ? download.download : undefined,
      required: typeof required === "number" ? required : undefined };
  };
  return { start, game, stop() { active = false; owner++; clear(); unsubscribe(); writer.stop(); } };
}
