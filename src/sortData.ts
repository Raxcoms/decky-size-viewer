import { LibrarySort, SortableGame, preferLive } from "./librarySort";
import { getEstimate, getInstalledSize, getSizeCache, putSizeCache, CachedValue } from "./api";
import { createCacheWriter } from "./cacheWriter";
import { isInstalledLocally, SteamApp } from "./steam";
import { applySortMeasurement, overlayMeasurements, subscribeMeasurements } from "./overlay";

export interface LibraryApp extends SteamApp { display_name?: string }

export function createSortData(onChange: () => void, onFailure: (error: unknown) => void) {
  const values = new Map<string, CachedValue>();
  const writer = createCacheWriter<CachedValue>(putSizeCache, console.error, 5000);
  let generation = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let activeSubscription: { unregister: () => void } | undefined;
  let cancelDetails: (() => void) | undefined;
  let jobKey = "";
  let owner = 0;
  let active = true;
  const unsubscribe = subscribeMeasurements(onChange);
  writer.start();
  void getSizeCache().then((entries) => {
    if (!active) return;
    for (const [key, value] of Object.entries(entries)) if (!values.has(key)) values.set(key, value);
    onChange();
  }).catch(console.error);

  const keyFor = (app: LibraryApp, mode: LibrarySort) => mode === "disk" ? `installed:${app.appid}`
    : mode === "required" ? `required:${app.appid}` : `${app.has_native_linux_binaries ? "download-linux" : "download"}:${app.appid}`;
  const record = (key: string, value: CachedValue) => {
    if (JSON.stringify(values.get(key)) === JSON.stringify(value)) return;
    values.set(key, value);
    if (value !== null) writer.put(key, value);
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
  const required = (app: LibraryApp) => new Promise<number | null>((resolve) => {
    let done = false;
    const finish = (value: number | null) => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      try { activeSubscription?.unregister?.(); } catch (error) { console.error(error); }
      activeSubscription = undefined;
      cancelDetails = undefined;
      resolve(value);
    };
    const timeout = setTimeout(() => finish(null), 4000);
    cancelDetails = () => finish(null);
    const api = (window as any).SteamClient?.Apps;
    if (typeof api?.RegisterForAppDetails !== "function") {
      onFailure(new Error("Steam app details are unavailable"));
      return finish(null);
    }
    try {
      activeSubscription = api.RegisterForAppDetails(app.appid, (detail: any) => {
        const size = Number(detail?.lDiskSpaceRequiredBytes);
        if (Number.isSafeInteger(size) && size > 0) finish(size);
      });
      if (done) { try { activeSubscription?.unregister?.(); } catch (error) { console.error(error); } activeSubscription = undefined; }
      else if (typeof activeSubscription?.unregister !== "function") {
        onFailure(new Error("Steam app details subscription is unavailable"));
        finish(null);
      }
    } catch (error) { onFailure(error); finish(null); }
  });
  const start = (apps: readonly LibraryApp[], mode: LibrarySort | undefined) => {
    if (!mode || !active) { clear(); return () => {}; }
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
      if (!active || token !== generation || index >= candidates.length) return;
      timer = setTimeout(async () => {
        timer = undefined;
        const app = candidates[index++];
        try {
          const value = mode === "disk" ? await getInstalledSize(app.appid)
            : mode === "download" ? await getEstimate(app.appid, app.has_native_linux_binaries ? "linux" : "windows")
              : await required(app);
          if (active && token === generation && value !== null) {
            record(keyFor(app, mode), value);
            applySortMeasurement(app, mode, value);
          }
        } catch (error) { console.error("Size Viewer could not refresh sort data", error); }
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
    const required = preferLive(live.required, values.get(`required:${app.appid}`));
    return { appid: app.appid, name: app.display_name || "", installed,
      installedBytes: size && typeof size === "object" && "bytes" in size ? size.bytes : undefined,
      library: size && typeof size === "object" && "library" in size ? size.library : null,
      incomplete: !!(size && typeof size === "object" && "incomplete" in size && size.incomplete),
      download: download && typeof download === "object" && "download" in download ? download.download : undefined,
      required: typeof required === "number" ? required : undefined };
  };
  return { start, game, stop() { active = false; clear(); unsubscribe(); writer.stop(); } };
}
