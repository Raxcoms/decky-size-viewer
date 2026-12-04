import { afterPatch, type Patch } from "@decky/ui";
import { routerHook } from "@decky/api";
import * as React from "react";
import { customSectionProps, groupGames, LibrarySort } from "./librarySort";
import { createSortData, LibraryApp } from "./sortData";
import { diskKey, folderForLibrary } from "./styles";
import { getLocale, t } from "./i18n";

const storageKey = "size-viewer-library-sort";
const choices: LibrarySort[] = ["download", "required", "disk"];
const prefix = "size-viewer:";

export function startLibrarySorting(): () => void {
  let active = true;
  let revision = 0;
  let notifyTimer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  const notify = () => {
    if (!active || notifyTimer !== undefined) return;
    notifyTimer = setTimeout(() => { notifyTimer = undefined; revision++; listeners.forEach((listener) => listener()); }, 500);
  };
  const data = createSortData(notify);
  const initial = localStorage.getItem(storageKey);
  let mode: LibrarySort | undefined = choices.find((choice) => choice === initial);
  const setMode = (value?: LibrarySort) => {
    mode = value;
    if (value) localStorage.setItem(storageKey, value); else localStorage.removeItem(storageKey);
    if (!value) data.start([], undefined);
    notify();
  };
  const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
  const gridTypes = new WeakMap<Function, React.ComponentType<any>>();
  const menuHandlers = new WeakMap<Function, Function>();
  const tabTypes = new WeakMap<Function, React.ComponentType<any>>();
  const memoTypes = new WeakMap<object, any>();

  function menu(original: Function): Function {
    const cached = menuHandlers.get(original);
    if (cached) return cached;
    const wrapped = (...args: any[]) => {
      const jsx = (window as any).SP_JSX;
      if (!active || !jsx?.jsx) return original(...args);
      // Steam creates the sort menu synchronously; restore the renderer before returning.
      const previous = jsx.jsx;
      const intercept = (type: any, props: any, ...rest: any[]) => {
        const options = props?.rgOptions;
        if (Array.isArray(options) && options.length >= 8 && options.every((option: any) => typeof option?.data === "number") && typeof props.onValueSelected === "function") {
          const select = props.onValueSelected;
          props = { ...props, rgOptions: [...options, ...choices.map((choice) => ({ data: prefix + choice,
            label: t(choice === "download" ? "sortDownload" : choice === "required" ? "sortRequired" : "sortDisk") }))],
            onValueSelected: (event: unknown, option: any) => {
              const next = choices.find((choice) => option?.data === prefix + choice);
              if (next) setMode(next); else { setMode(undefined); select(event, option); }
            } };
        }
        return previous(type, props, ...rest);
      };
      jsx.jsx = intercept;
      try { return original(...args); } finally { if (jsx.jsx === intercept) jsx.jsx = previous; }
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
      const folder = folders.find((item: any) => diskKey(item) === path) || folderForLibrary(folders, path);
      return folder?.strUserLabel || folder?.strDriveName || path;
    }
    if (key === "unknown") return t(current === "disk" ? "sortUnknownDisk" : "sortUnknown");
    if (key.startsWith("size:")) return t("sortUnderSize", { size: new Intl.NumberFormat(getLocale()).format(Number(key.slice(5))) });
    const labels = { installed: "sortInstalled", uninstalled: "sortUninstalled" } as const;
    const label = labels[key as keyof typeof labels];
    return label ? t(label) : key;
  }

  function gridType(original: Function): React.ComponentType<any> {
    const cached = gridTypes.get(original);
    if (cached) return cached;
    const Grid = (props: any) => {
      React.useSyncExternalStore(subscribe, () => revision);
      const current = active ? mode : undefined;
      const apps = Array.isArray(props.appOverviews) ? props.appOverviews as LibraryApp[] : [];
      const appKey = apps.map((app) => `${app.appid}:${app.local_per_client_data?.installed === true}:${app.has_native_linux_binaries === true}`).join(",");
      React.useEffect(() => data.start(apps, current), [appKey, current]);
      const refs = React.useRef(new Map<string, { section: React.RefObject<any>; items: React.RefObject<any> }>());
      const tree = original(props);
      if (!current) return tree;
      return mapChildren(tree, (element) => {
        const sections = element.props?.childSections;
        if (!Array.isArray(sections) || !sections.length || !sections.every((section: any) => Array.isArray(section.children))) return element;
        const children = sections.flatMap((section: any) => section.children);
        const byId = new Map(children.map((child: any) => [child.m_overview?.appid, child]));
        const folders = (window as any).installFolderStore?.AllInstallFolders || [];
        const groups = groupGames(children.map((child: any) => {
          const game = data.game(child.m_overview);
          const folder = folderForLibrary(folders, game.library);
          return folder ? { ...game, library: diskKey(folder) || game.library } : game;
        }), current);
        const template = sections[0];
        const childSections = groups.map((group, index) => {
          let ref = refs.current.get(group.key);
          if (!ref) { ref = { section: React.createRef(), items: React.createRef() }; refs.current.set(group.key, ref); }
          return { ...template, subSectionName: sectionLabel(group.key, current), sectionIndex: index,
            hideHeaderIfEmpty: false, children: group.games.map((game) => byId.get(game.appid)).filter(Boolean),
            refSection: ref.section, refItemsPerRow: ref.items };
        });
        return React.cloneElement(element, customSectionProps(element.props, childSections));
      });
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
        return mapChildren(result, (child) => {
          if (typeof child.type !== "function" || !Array.isArray(child.props?.appOverviews) || !child.props?.strCollectionId) return child;
          return React.createElement(gridType(child.type), { ...child.props, key: child.key });
        });
      };
      tabTypes.set(original, Wrapped);
    }
    const show = element.props.showSortingContextMenu;
    return React.createElement(Wrapped, { ...element.props, showSortingContextMenu: typeof show === "function" ? menu(show) : show, key: element.key });
  }

  function wrapTabs(tree: any): any {
    return mapChildren(tree, (element) => {
      const tabs = element.props?.tabs;
      if (!Array.isArray(tabs) || typeof element.props.showSortingContextMenu !== "function") return element;
      const mapped = tabs.map((tab: any) => ({ ...tab, content: wrapTab(tab.content),
        footer: typeof tab.footer?.onOptionsButton === "function"
          ? { ...tab.footer, onOptionsButton: menu(tab.footer.onOptionsButton) } : tab.footer }));
      const below = element.props.belowHeaderTabsContent;
      const belowMenu = below?.props?.showSortingContextMenu;
      const belowHeaderTabsContent = React.isValidElement(below) && typeof belowMenu === "function"
        ? React.cloneElement(below as React.ReactElement<any>, { showSortingContextMenu: menu(belowMenu) }) : below;
      return React.cloneElement(element, { ...element.props, tabs: mapped, belowHeaderTabsContent,
        showSortingContextMenu: menu(element.props.showSortingContextMenu) });
    });
  }

  const patches: WeakRef<Patch>[] = [];
  const routeElements = new WeakMap<object, React.ReactElement>();
  const routePatch = routerHook.addPatch("/library", (route: any) => {
    if (!active || typeof route.children?.type !== "function") return route;
    const existing = routeElements.get(route.children);
    if (existing) return { ...route, children: existing };
    const child = React.cloneElement(route.children) as React.ReactElement;
    routeElements.set(route.children, child);
    patches.push(new WeakRef(afterPatch(child, "type", (_args, outer: any) => {
      if (!active || typeof outer?.type !== "function") return outer;
      const copy = React.cloneElement(outer);
      patches.push(new WeakRef(afterPatch(copy, "type", (_innerArgs, inner: any) => {
        if (!active || typeof inner?.type?.type !== "function") return inner;
        let Wrapped = memoTypes.get(inner.type);
        if (!Wrapped) {
          const original = inner.type.type;
          Wrapped = { ...inner.type, type: (props: any) => {
            const result = original(props);
            return active ? wrapTabs(result) : result;
          } };
          memoTypes.set(inner.type, Wrapped);
        }
        return React.createElement(Wrapped, { ...inner.props, key: inner.key });
      })));
      return copy;
    })));
    return { ...route, children: child };
  });
  return () => {
    active = false;
    routerHook.removePatch("/library", routePatch);
    for (const reference of patches.reverse()) {
      const patch = reference.deref();
      try { if (patch && !patch.hasUnpatched) patch.unpatch(); } catch (error) { console.error(error); }
    }
    data.stop();
    if (notifyTimer !== undefined) clearTimeout(notifyTimer);
    listeners.clear();
  };
}
