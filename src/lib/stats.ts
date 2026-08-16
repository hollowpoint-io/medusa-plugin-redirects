export type RedirectStatRow = {
  from_path: string
  to_path: string
  is_active?: boolean
}

export type RedirectStats = {
  total: number
  active: number
  inactive: number
  to_homepage: number
  chained: number
  loops: number
}

function collapseToPath(target: string, primaryDomain?: string): string {
  if (target.startsWith("/")) return target
  if (!primaryDomain) return target
  try {
    const u = new URL(target)
    const host = u.hostname.replace(/^www\./, "")
    const domain = primaryDomain.replace(/^www\./, "")
    if (host === domain || host.endsWith(`.${domain}`)) {
      return u.pathname || "/"
    }
  } catch {
    /* not a URL */
  }
  return target
}

export function computeRedirectStats(
  rows: RedirectStatRow[],
  primaryDomain?: string
): RedirectStats {
  const fromSet = new Set(rows.map((r) => r.from_path))
  let toHome = 0
  let chained = 0
  const map = new Map<string, string>()

  for (const r of rows) {
    const t = collapseToPath(r.to_path, primaryDomain)
    map.set(r.from_path, t)
    if (t === "/" || t === "") toHome++
    else if (fromSet.has(t)) chained++
  }

  let loops = 0
  const color = new Map<string, number>()
  const inCycle = (start: string): boolean => {
    let node: string | undefined = start
    const path: string[] = []
    const local = new Set<string>()
    while (node && map.has(node)) {
      if (local.has(node)) return true
      if (color.get(node) === 1) break
      local.add(node)
      path.push(node)
      node = map.get(node)
    }
    for (const n of path) color.set(n, 1)
    return false
  }
  for (const from of map.keys()) {
    if (color.get(from) === 1) continue
    if (inCycle(from)) loops++
  }

  const active = rows.filter((r) => r.is_active !== false).length

  return {
    total: rows.length,
    active,
    inactive: rows.length - active,
    to_homepage: toHome,
    chained,
    loops,
  }
}
