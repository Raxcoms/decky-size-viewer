import type { SteamApp } from "./steam";

// Steam does not expose the app for every library image through a public API.
export function appForImage(image: Element): SteamApp | undefined {
  const key = Object.keys(image).find((item) => item.startsWith("__reactFiber"));
  let fiber = key ? (image as any)[key] : undefined;
  while (fiber) {
    const app = fiber.memoizedProps?.app;
    if (Number.isInteger(app?.appid) && app.appid > 0) return app;
    fiber = fiber.return;
  }
  return undefined;
}

export function isLibraryArtwork(image: Element, containerClass?: string): boolean {
  const root = image.parentElement;
  return !!root && (image.matches("img[src*='/library_capsule.jpg'], img[src*='/library_600x900.jpg'], img[src*='/library_header.jpg']") || !!containerClass && root.classList.contains(containerClass));
}
