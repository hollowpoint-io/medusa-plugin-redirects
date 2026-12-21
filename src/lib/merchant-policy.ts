import { MedusaError } from "@medusajs/framework/utils"

const reserved = /^\/(?:admin|api|auth|account|checkout|cart|password|editorial-preview|merchant-preview|_next|\.well-known)(?:\/|$)/i
export function publicRedirectPath(value: string, source = false): string {
  const path = value.trim()
  if (!path.startsWith("/") || path.includes("//") || /[\\?#\x00-\x20\x7f]/.test(path) || /%(?:2f|5c|2e|25|3f|23|0[0-9a-f]|1[0-9a-f]|7f)/i.test(path) || path.length > 1024 || path.split("/").some((segment) => segment === "." || segment === "..")) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Use a same-store public path, without query, fragment, encoded separators or credentials")
  try { decodeURIComponent(path) } catch { throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid URL encoding") }
  const normalized = path.length > 1 ? path.replace(/\/+$/, "") : path
  if (reserved.test(decodeURIComponent(normalized)) || /^\/(?:robots\.txt|sitemap\.xml|favicon\.ico)$/i.test(decodeURIComponent(normalized)) || (source && normalized === "/")) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Reserved storefront paths cannot be redirected")
  return normalized
}

export type CsvRedirect = { row: number; from_path: string; to_path: string; status_code: number; note: string | null; error?: string }
export function parseRedirectCsv(input: string, format: "native" | "shopify"): CsvRedirect[] {
  if (Buffer.byteLength(input, "utf8") > 2000000) throw new MedusaError(MedusaError.Types.INVALID_DATA, "CSV is limited to2MB and5000 rows")
  const text = input.replace(/^\uFEFF/, "")
  const records: { row: number; cells: string[] }[] = []
  let cells: string[] = [], field = "", quoted = false, closed = false, line = 1, start = 1
  const finish = () => { cells.push(field); if (cells.some((cell) => cell.trim())) records.push({ row: start, cells }); cells = []; field = ""; closed = false; if (records.length > 5001) throw new MedusaError(MedusaError.Types.INVALID_DATA, "CSV accepts at most5000 data rows") }
  for (let index = 0; index < text.length; index++) {
    const character = text[index]
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') { field += '"'; index++ }
      else if (character === '"') { quoted = false; closed = true }
      else { field += character; if (character === "\n") line++ }
    } else if (character === '"') {
      if (field || closed) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Row${line}: unexpected quote`)
      quoted = true
    } else if (character === ",") { cells.push(field); field = ""; closed = false }
    else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index++
      finish(); line++; start = line
    } else {
      if (closed && character.trim()) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Row${line}: text after closing quote`)
      if (!closed) field += character
    }
  }
  if (quoted) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Row${start}: unclosed quoted field`)
  finish()
  const header = records.shift()?.cells.map((cell) => cell.trim().toLowerCase()) ?? []
  const expected = format === "shopify" ? ["redirect from", "redirect to"] : ["from_path", "to_path"]
  if (header[0] !== expected[0] || header[1] !== expected[1] || header.some((cell, index) => index >= 2 && !(format === "native" && ((index === 2 && cell === "status_code") || (index === 3 && cell === "note"))))) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Declared ${format} CSV requires ${expected.join(",")}${format === "native" ? "[,status_code,note]" : ""}`)
  if (!records.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "CSV has no data rows")
  const seen = new Map<string, CsvRedirect>()
  return records.map(({ row, cells: values }) => {
    const result: CsvRedirect = { row, from_path: values[0]?.trim() ?? "", to_path: values[1]?.trim() ?? "", status_code: values[2]?.trim() ? Number(values[2]) : 301, note: values[3]?.trim() || null }
    try {
      if (values.length !== header.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Column count differs from the header")
      result.from_path = publicRedirectPath(result.from_path, true)
      result.to_path = publicRedirectPath(result.to_path)
      if (![301, 302, 307, 308].includes(result.status_code)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Status must be301,302,307 or308")
      if ((result.note?.length ?? 0) > 500) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Note exceeds500 characters")
      if (result.from_path === result.to_path) throw new MedusaError(MedusaError.Types.INVALID_DATA, "A redirect cannot target itself")
      const previous = seen.get(result.from_path)
      if (previous) { previous.error = `Duplicate source also on row${row}`; throw new MedusaError(MedusaError.Types.INVALID_DATA, `Duplicate source from row${previous.row}`) }
      seen.set(result.from_path, result)
    } catch (error) { result.error = error instanceof Error ? error.message : "Invalid redirect" }
    return result
  })
}

export function redirectIssue(rows: { from_path: string; to_path: string; is_active: boolean }[], source: string) {
  return analyzeRedirectGraph(rows).get(source) ?? { issue: null, destination: null }
}
export function analyzeRedirectGraph(rows: { from_path: string; to_path: string; is_active: boolean }[]) {
  const graph = new Map(rows.filter((row) => row.is_active).map((row) => [row.from_path, row.to_path]))
  const results = new Map<string, { issue: "loop" | "chain" | null; destination: string | null }>()
  for (const source of graph.keys()) {
    if (results.has(source)) continue
    const visited = new Set<string>(), chain: string[] = []
    let target = source
    while (graph.has(target) && !results.has(target) && !visited.has(target)) {
      visited.add(target); chain.push(target); target = graph.get(target)!
    }
    const looping = visited.has(target) || results.get(target)?.issue === "loop"
    const destination = looping ? null : results.get(target)?.destination ?? target
    for (const node of chain) results.set(node, { issue: looping ? "loop" : graph.has(graph.get(node)!) ? "chain" : null, destination })
  }
  return results
}
export function exportRedirectCsv(rows: { from_path: string; to_path: string; status_code: number; note: string | null }[]) {
  const quote = (value: string) => `"${(/^[\s]*[=+@-]/.test(value) ? "'" + value : value).replace(/"/g, '""')}"`
  return "from_path,to_path,status_code,note\r\n" + rows.map((row) => [row.from_path, row.to_path, String(row.status_code), row.note ?? ""].map(quote).join(",")).join("\r\n")
}
