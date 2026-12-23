// Prerender sets this so Blog pages can emit the matching post HTML.
export const ssrLocation = { pathname: "/" };

export function currentPathname(): string {
  if (typeof window !== "undefined") return window.location.pathname || "/";
  return ssrLocation.pathname || "/";
}
