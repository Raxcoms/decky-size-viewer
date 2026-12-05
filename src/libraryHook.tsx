import { afterPatch, type Patch } from "@decky/ui";
import { routerHook } from "@decky/api";
import * as React from "react";
import { createSectionLabels, customSectionProps, groupGames, LibrarySort } from "./librarySort";
import { createSortData, LibraryApp } from "./sortData";
import { folderForLibrary, libraryDiskLabel, librarySortPath } from "./styles";
import { getLocale, t } from "./i18n";
import { createFeatureGuard } from "./featureGuard";
import { nativeSortValue, restoredCustomSort } from "./sortSelection";
import { getLibraryDisks } from "./api";

const storageKey = "size-viewer-library-sort";
const choices: LibrarySort[] = ["download", "required", "disk"];
const prefix = "size-viewer:";
const nativeSortKey = "size-viewer-native-sort";

export function startLibrarySorting(onFailure: (error: unknown) => void): () => void {
  let active = true;
  let revision = 0;
  let notifyTimer: ReturnType<typeof setTimeout> | undefined;
  let diskRefresh: ReturnType<typeof setInterval> | undefined;
  let diskLookup = 0;
  let disks: Record<string, string> = {};
  const listeners = new Set<() => void>();
  const notify = () => {
    if (!active || notifyTimer !== undefined) return;
    notifyTimer = setTimeout(() => { notifyTimer = undefined; revision++; listeners.forEach((listener) => listener()); }, 500);
  };
  const initial = localStorage.getItem(storageKey);
  const nativeSort = () => nativeSortValue(localStorage.getItem("AppGridDisplaySettings"));
  let mode: LibrarySort | undefined = restoredCustomSort(choices.find((choice) => choice === initial), localStorage.getItem(nativeSortKey), nativeSort());
  const refreshDisks = () => {
    if (!active || mode !== "disk") return;
    const request = ++diskLookup;
    void getLibraryDisks().then((result) => {
      if (!active || mode !== "disk" || request !== diskLookup) return;
      if (JSON.stringify(disks) !== JSON.stringify(result)) { disks = result; notify(); }
    }).catch((error) => console.error("Size Viewer could not identify library disks", error));
  };
  if (initial && !mode) { localStorage.removeItem(storageKey); localStorage.removeItem(nativeSortKey); }
  else if (mode && localStorage.getItem(nativeSortKey) === null && nativeSort() !== null) localStorage.setItem(nativeSortKey, nativeSort()!);
  const guard = createFeatureGuard((error) => {
    mode = undefined;
    try { data.start([], undefined); } catch (cleanupError) { console.error(cleanupError); }
    queueMicrotask(() => {
      if (!active) return;
      revision++;
      listeners.forEach((listener) => listener());
      onFailure(error);
    });
  });
  const data = createSortData(notify, (error) => guard.fail(error));
  const setMode = (value?: LibrarySort) => {
    mode = value;
    diskLookup++;
    refreshDisks();
    if (value) {
      localStorage.setItem(storageKey, value);
      const native = nativeSort();
      if (native !== null) localStorage.setItem(nativeSortKey, native);
    } else {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(nativeSortKey);
    }
    if (!value) data.start([], undefined);
    notify();
  };
  const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
  const gridTypes = new WeakMap<Function, React.ComponentType<any>>();
  const menuHandlers = new WeakMap<Function, Function>();
  const tabTypes = new WeakMap<Function, React.ComponentType<any>>();
  const collectionTypes = new WeakMap<Function, React.ComponentType<any>>();
  const memoTypes = new WeakMap<object, any>();

  function menu(original: Function): Function {
    const cached = menuHandlers.get(original);
    if (cached) return cached;
    const wrapped = (...args: any[]) => {
      const jsx = (window as any).SP_JSX;
      if (!active || guard.failed) return original(...args);
      if (!jsx?.jsx) { guard.fail(new Error("Steam sort menu is unavailable")); return original(...args); }
      let matched = false;
      // Steam creates the sort menu synchronously; restore the renderer before returning.
      const previous = jsx.jsx;
      const intercept = (type: any, props: any, ...rest: any[]) => {
        const updated = guard.run(() => {
          const options = props?.rgOptions;
          if (!Array.isArray(options) || options.length < 8 || !options.every((option: any) => typeof option?.data === "number") || typeof props.onValueSelected !== "function") return props;
          matched = true;
          const select = props.onValueSelected;
          return { ...props, rgOptions: [...options, ...choices.map((choice) => ({ data: prefix + choice,
            label: t(choice === "download" ? "sortDownload" : choice === "required" ? "sortRequired" : "sortDisk") }))],
            onValueSelected: (event: unknown, option: any) => {
              const next = choices.find((choice) => option?.data === prefix + choice);
              if (next) guard.run(() => setMode(next), () => undefined);
              else { guard.run(() => setMode(undefined), () => undefined); select(event, option); }
            } };
        }, () => props);
        return previous(type, updated, ...rest);
      };
      try { jsx.jsx = intercept; } catch (error) { guard.fail(error); return original(...args); }
      try {
        const result = original(...args);
        if (!matched) guard.fail(new Error("Steam sort options were not found"));
        return result;
      } catch (error) {
        guard.fail(error);
        return undefined;
      } finally { if (jsx.jsx === intercept) jsx.jsx = previous; }
    };
    menuHandlers.set(original, wrapped);
    return wrapped;
  }

  function mapChildren(node: any, transform: (element: any) => any): any {
    if (Array.isArray(node)) return node.map((child) => mapChildren(child, transform));
    if (!React.isValidElement(node)) return node;
    const element: any = node;
    const result = transform(element);
    if (result !== element) return result;
    const children = element.props?.children;
    if (children === undefined) return element;
    const next = mapChildren(children, transform);
    return next === children ? element : React.cloneElement(element, undefined, next);
  }

  function sectionLabel(key: string, current: LibrarySort): string {
    if (key.startsWith("disk:")) {
      const path = key.slice(5);
      const folders = (window as any).installFolderStore?.AllInstallFolders || [];
      const folder = folderForLibrary(folders, path);
      return libraryDiskLabel(folder, t("sortInternalDisk")) || t("sortDiskLabel");
    }
    if (key === "unknown") return t(current === "disk" ? "sortUnknownDisk" : "sortUnknown");
    if (key.startsWith("size:")) return t("sortUpToSize", { size: new Intl.NumberFormat(getLocale()).format(Number(key.slice(5))) });
    const labels = { installed: "sortInstalled", uninstalled: "sortUninstalled" } as const;
    const label = labels[key as keyof typeof labels];
    return label ? t(label) : key;
  }

  function gridType(original: Function): React.ComponentType<any> {
    const cached = gridTypes.get(original);
    if (cached) return cached;
    const Grid = (props: any) => {
      React.useSyncExternalStore(subscribe, () => revision);
      const current = active && !guard.failed ? mode : undefined;
      const apps = Array.isArray(props.appOverviews) ? props.appOverviews as LibraryApp[] : [];
      const appKey = guard.run(() => apps.map((app) => `${app.appid}:${app.local_per_client_data?.installed === true}:${app.has_native_linux_binaries === true}`).join(","), () => "");
      React.useEffect(() => guard.run(() => data.start(apps, current), () => () => {}), [appKey, current]);
      const refs = React.useRef(new Map<string, { section: React.RefObject<any>; items: React.RefObject<any> }>());
      const labelsFor = React.useRef(new Map<string, ReturnType<typeof createSectionLabels>>());
      const tree = original(props);
      if (!current) return tree;
      return guard.run(() => {
        let matched = false;
        const result = mapChildren(tree, (element) => {
          const sections = element.props?.childSections;
          if (!Array.isArray(sections) || !sections.length || !sections.every((section: any) => Array.isArray(section.children))) return element;
          matched = true;
          const children = sections.flatMap((section: any) => section.children);
          const byId = new Map(children.map((child: any) => [child.m_overview?.appid, child]));
          const folders = (window as any).installFolderStore?.AllInstallFolders || [];
          const groups = groupGames(children.map((child: any) => {
            const game = data.game(child.m_overview);
            return { ...game, library: librarySortPath(folders, game.library, disks) };
          }), current);
          const template = sections[0];
          const labelScope = `${current}:${getLocale()}`;
          let labeler = labelsFor.current.get(labelScope);
          if (!labeler) { labeler = createSectionLabels(); labelsFor.current.set(labelScope, labeler); }
          const labels = labeler(groups.map((group) => ({ key: group.key, label: sectionLabel(group.key, current),
            provisional: group.key.startsWith("disk:") && !folderForLibrary(folders, group.key.slice(5)) })));
          const childSections = groups.map((group, index) => {
            let ref = refs.current.get(group.key);
            if (!ref) { ref = { section: React.createRef(), items: React.createRef() }; refs.current.set(group.key, ref); }
            return { ...template, subSectionName: labels[index], sectionIndex: index,
              hideHeaderIfEmpty: false, children: group.games.map((game) => byId.get(game.appid)).filter(Boolean),
              refSection: ref.section, refItemsPerRow: ref.items };
          });
          return React.cloneElement(element, customSectionProps(element.props, childSections));
        });
        if (!matched && apps.length) throw new Error("Steam library sections were not found");
        return result;
      }, () => tree);
    };
    gridTypes.set(original, Grid);
    return Grid;
  }

  function wrapTab(element: any): any {
    if (typeof element?.type !== "function") return element;
    const original = element.type;
    if (!original.toString().includes("Library_FilteredByHeader")) return element;
    let Wrapped = tabTypes.get(original);
    if (!Wrapped) {
      Wrapped = (props: any) => {
        const result = original(props);
        if (!active || guard.failed) return result;
        return guard.run(() => {
          let matched = false;
          const tree = mapChildren(result, (child) => {
            if (typeof child.type !== "function" || !Array.isArray(child.props?.appOverviews) || !child.props?.strCollectionId) return child;
            matched = true;
            return React.createElement(gridType(child.type), { ...child.props, key: child.key });
          });
          if (!matched && props.collection) throw new Error("Steam library grid was not found");
          return tree;
        }, () => result);
      };
      tabTypes.set(original, Wrapped);
    }
    const show = element.props.showSortingContextMenu;
    return React.createElement(Wrapped, { ...element.props, showSortingContextMenu: typeof show === "function" ? menu(show) : show, key: element.key });
  }

  function wrapCollection(element: any): any {
    if (typeof element?.type !== "function" || !element.props?.collectionid) return element;
    const original = element.type;
    let Wrapped = collectionTypes.get(original);
    if (!Wrapped) {
      Wrapped = (props: any) => {
        const result = original(props);
        if (!active || guard.failed) return result;
        return guard.run(() => mapChildren(result, (child) => {
          if (child.props?.collection) return wrapTab(child);
          if (child.props?.collectionid && child.type !== original) return wrapCollection(child);
          return child;
        }), () => result);
      };
      collectionTypes.set(original, Wrapped);
    }
    const show = element.props.showSortingContextMenu;
    return React.createElement(Wrapped, { ...element.props, showSortingContextMenu: typeof show === "function" ? menu(show) : show, key: element.key });
  }

  function wrapTabs(tree: any): any {
    if (!tree) return tree;
    let matched = false;
    const result = mapChildren(tree, (element) => {
      const tabs = element.props?.tabs;
      if (!Array.isArray(tabs) || typeof element.props.showSortingContextMenu !== "function") return element;
      matched = true;
      let candidates = 0;
      let wrapped = 0;
      const mapped = tabs.map((tab: any) => {
        const content = tab.content?.props?.collectionid ? wrapCollection(tab.content) : wrapTab(tab.content);
        if (typeof tab.content?.type === "function" && tab.content?.props?.collection) {
          candidates++;
          if (content !== tab.content) wrapped++;
        }
        return { ...tab, content,
        footer: typeof tab.footer?.onOptionsButton === "function"
          ? { ...tab.footer, onOptionsButton: menu(tab.footer.onOptionsButton) } : tab.footer };
      });
      const hasSortTabs = tabs.some((tab: any) => typeof tab.footer?.onOptionsButton === "function");
      if ((candidates || hasSortTabs) && !wrapped) throw new Error("Steam library tab grid was not found");
      const below = element.props.belowHeaderTabsContent;
      const belowMenu = below?.props?.showSortingContextMenu;
      const belowHeaderTabsContent = React.isValidElement(below) && typeof belowMenu === "function"
        ? React.cloneElement(below as React.ReactElement<any>, { showSortingContextMenu: menu(belowMenu) }) : below;
      return React.cloneElement(element, { ...element.props, tabs: mapped, belowHeaderTabsContent,
        showSortingContextMenu: menu(element.props.showSortingContextMenu) });
    });
    if (!matched) throw new Error("Steam library tabs were not found");
    return result;
  }

  const patches: WeakRef<Patch>[] = [];
  refreshDisks();
  diskRefresh = setInterval(refreshDisks, 30000);
  const routeElements = new WeakMap<object, React.ReactElement>();
  let routePatch: ReturnType<typeof routerHook.addPatch>;
  try { routePatch = routerHook.addPatch("/library", (route: any) => guard.run(() => {
    if (!active) return route;
    if (typeof route.children?.type !== "function") { guard.fail(new Error("Steam library route was not found")); return route; }
    const existing = routeElements.get(route.children);
    if (existing) return { ...route, children: existing };
    const child = React.cloneElement(route.children) as React.ReactElement;
    routeElements.set(route.children, child);
    patches.push(new WeakRef(afterPatch(child, "type", (_args, outer: any) => guard.run(() => {
      if (!active || !outer) return outer;
      if (typeof outer.type !== "function") { guard.fail(new Error("Steam library component was not found")); return outer; }
      const copy = React.cloneElement(outer);
      patches.push(new WeakRef(afterPatch(copy, "type", (_innerArgs, inner: any) => guard.run(() => {
        if (!active || !inner) return inner;
        if (typeof inner.type?.type !== "function") { guard.fail(new Error("Steam library layout was not found")); return inner; }
        let Wrapped = memoTypes.get(inner.type);
        if (!Wrapped) {
          const original = inner.type.type;
          Wrapped = { ...inner.type, type: (props: any) => {
            const result = original(props);
            return active ? guard.run(() => wrapTabs(result), () => result) : result;
          } };
          memoTypes.set(inner.type, Wrapped);
        }
        return React.createElement(Wrapped, { ...inner.props, key: inner.key });
      }, () => inner))));
      return copy;
    }, () => outer))));
    return { ...route, children: child };
  }, () => route)); } catch (error) { if (diskRefresh !== undefined) clearInterval(diskRefresh); data.stop(); throw error; }
  return () => {
    active = false;
    diskLookup++;
    if (diskRefresh !== undefined) clearInterval(diskRefresh);
    revision++;
    listeners.forEach((listener) => listener());
    try { routerHook.removePatch("/library", routePatch); } catch (error) { console.error(error); }
    for (const reference of patches.reverse()) {
      const patch = reference.deref();
      try { if (patch && !patch.hasUnpatched) patch.unpatch(); } catch (error) { console.error(error); }
    }
    try { data.stop(); } catch (error) { console.error(error); }
    if (notifyTimer !== undefined) clearTimeout(notifyTimer);
    listeners.clear();
  };
}
