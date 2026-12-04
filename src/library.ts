export function isLibraryGridRoute(pathname: string): boolean {
  return /^\/(?:routes\/)?library(?:\/?$|\/(?:tab|collection)(?:\/|$))/.test(pathname);
}

export function isLibrarySearchRoute(pathname: string): boolean {
  return /^\/(?:routes\/)?search(?:\/?$|\/tab\/(?:All|Library)\/?$)/.test(pathname);
}
