/** Ensure a leading slash; trim trailing slash (except root). Leave absolute URLs alone. */
export function normalizePath(p: string): string {
  let s = p.trim()
  if (!s) return s
  if (!/^https?:\/\//i.test(s)) {
    if (!s.startsWith("/")) s = "/" + s
    if (s.length > 1) s = s.replace(/\/+$/, "")
  }
  return s
}

/**
 * Candidate `from_path` values for a storefront lookup. Covers trailing-slash
 * and query-string permutations so middleware can match a single row.
 */
export function getRedirectCandidates(path: string): string[] {
  const [pathname, query = ""] = path.split("?", 2)
  const trimmedPathname =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  const pathWithQuery = query ? `${pathname}?${query}` : pathname
  const trimmedWithQuery = query
    ? `${trimmedPathname}?${query}`
    : trimmedPathname

  return Array.from(
    new Set([pathWithQuery, trimmedWithQuery, pathname, trimmedPathname])
  ).filter(Boolean)
}
