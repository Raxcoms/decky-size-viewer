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

// Covers can have a language suffix or be custom images set by the user.
const artworkSource = /\/(?:(?:library_(?:capsule|600x900|header)|header)(?:_[a-z0-9]+)*|customimages\/\d+p?)\.(?:jpe?g|png|webp)(?:\?|$)/i;

export function isLibraryArtwork(image: Element, containerClass?: string): boolean {
  const root = image.parentElement;
  return !!root && (artworkSource.test(image.getAttribute("src") || "") || !!containerClass && root.classList.contains(containerClass));
}
