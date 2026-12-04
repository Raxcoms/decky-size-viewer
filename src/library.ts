export function isLibraryGridRoute(pathname: string): boolean {
  return /^\/(?:routes\/)?library(?:\/?$|\/(?:tab|collection)(?:\/|$))/.test(pathname);
}
