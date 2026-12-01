import { locales, type Locale } from "./config";

/**
 * Rewrite a pathname to the same route under another locale. The middleware
 * always redirects unprefixed paths, so the only two shapes that reach the UI
 * are `/es` and `/es/...`; anything else is prefixed defensively.
 */
export function switchLocalePath(pathname: string, target: Locale): string {
  for (const locale of locales) {
    const prefix = `/${locale}`;
    if (pathname === prefix) return `/${target}`;
    if (pathname.startsWith(`${prefix}/`)) {
      return `/${target}${pathname.slice(prefix.length)}`;
    }
  }
  if (pathname === "/" || pathname === "") return `/${target}`;
  return `/${target}${pathname.startsWith("/") ? "" : "/"}${pathname}`;
}
