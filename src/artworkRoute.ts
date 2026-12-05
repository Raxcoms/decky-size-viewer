export function shouldProbeLibraryArtwork(path: string, libraryRoute: boolean): boolean {
  return libraryRoute && !/\/(?:tab\/Collections|collections)\/?$/i.test(path);
}
