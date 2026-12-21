import { exportRedirectCsv, parseRedirectCsv, publicRedirectPath, redirectIssue } from "../merchant-policy"
import { observationPath, recentDailyCounts, referrerHostname } from "../not-found-policy"

describe("Merchant redirect CSV", () => {
  it("parses BOM, CRLF, commas, escaped quotes and multiline quoted notes", () => {
    const rows = parseRedirectCsv('\uFEFFfrom_path,to_path,status_code,note\r\n"/old,one",/store,301,"a ""quote""\r\nnext"\r\n', "native")
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ row: 2, from_path: "/old,one", note: 'a "quote"\r\nnext', status_code: 301 })
    expect(rows[0].error).toBeUndefined()
  })
  it("requires declared headers and rejects malformed CSV and excessive row counts", () => {
    expect(parseRedirectCsv('Redirect from,Redirect to\r\n/old,/store', "shopify")[0].error).toBeUndefined()
    expect(() => parseRedirectCsv('Redirect from,Redirect to\n/old,/store', "native")).toThrow()
    expect(() => parseRedirectCsv('from_path,to_path\n"/old,/store', "native")).toThrow()
    expect(() => parseRedirectCsv('from_path,to_path\n"/old"oops,/store', "native")).toThrow()
    expect(() => parseRedirectCsv('from_path,to_path\n' + Array.from({ length: 5001 }, (_, index) => `/old-${index},/store`).join('\n'), "native")).toThrow()
    expect(parseRedirectCsv('from_path,to_path\n' + Array.from({ length: 5000 }, (_, index) => `/old-${index},/store`).join('\n'), "native")).toHaveLength(5000)
  })
  it("reports every duplicate row plus invalid paths/status and self-targets", () => {
    const rows = parseRedirectCsv('from_path,to_path,status_code\n/old/,/store,301\n/old,/other,302\n/old,/third,301\n/self,/self,301\n/api/token,/store,301\n/from,https://external.invalid,301\n/from2,/store,200', "native")
    expect(rows.every((row) => Boolean(row.error))).toBe(true)
    expect(rows[0].error).toContain("Duplicate")
  })
  it("exports quoted native rows that parse again", () => {
    const input = [{ from_path: "/old,one", to_path: "/store", status_code: 302, note: 'quoted "note"' }]
    expect(parseRedirectCsv(exportRedirectCsv(input), "native")[0]).toMatchObject(input[0])
  })
  it("identifies chains and loops including incoming paths", () => {
    const rows = [{ from_path: "/one", to_path: "/two", is_active: true }, { from_path: "/two", to_path: "/store", is_active: true }]
    expect(redirectIssue(rows, "/one")).toEqual({ issue: "chain", destination: "/store" })
    expect(redirectIssue([{ ...rows[0] }, { ...rows[1], to_path: "/one" }], "/one").issue).toBe("loop")
  })
  it("neutralizes spreadsheet formulas in exported notes", () => {
    expect(exportRedirectCsv([{ from_path: "/old", to_path: "/store", status_code: 301, note: "=HYPERLINK(\"unsafe\")" }])).toContain("\"'=HYPERLINK")
  })
})
describe("Public destination and advisory404 privacy", () => {
  it.each(["https://example.invalid", "//example.invalid", "/api/key", "/%61pi/key", "/account/me", "/checkout", "/auth", "/password", "/_next/x", "/a?token=secret", "/a#secret", "/a/../b", "/%2e%2e/b", "/%252fapi", "/a\\b", "/a\nsecret"])("rejects %s", (path) => {
    expect(() => publicRedirectPath(path, true)).toThrow()
    expect(observationPath(path)).toBeNull()
  })
  it("accepts bounded public paths and hostname-only referrers", () => {
    expect(observationPath("/products/missing/")).toBe("/products/missing")
    expect(observationPath("/orders/order_customer-private")).toBeNull()
    expect(observationPath("/products/" + "a".repeat(512))).toBeNull()
    expect(referrerHostname("Search.Example.Invalid")).toBe("search.example.invalid")
    expect(referrerHostname("https://example.invalid/account?id=1")).toBeNull()
    expect(referrerHostname("user@example.com")).toBeNull()
    expect(referrerHostname("192.0.2.1")).toBeNull()
    expect(referrerHostname("2130706433")).toBeNull()
    expect(referrerHostname("::1")).toBeNull()
  })
  it("retains only thirty UTC daily counts, rejects future and malformed buckets", () => {
    expect(recentDailyCounts({ "2026-08-07": 1, "2026-08-08": 2, "2026-09-06": 3, "2026-09-07": 4, invalid: 1 }, new Date("2026-09-06T12:00:00Z"))).toEqual({ "2026-08-08": 2, "2026-09-06": 3 })
  })
})
