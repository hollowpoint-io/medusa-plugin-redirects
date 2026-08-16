import { getRedirectCandidates, normalizePath } from "../paths"

describe("normalizePath", () => {
  it("adds a leading slash and strips a trailing slash", () => {
    expect(normalizePath("collections/sale/")).toBe("/collections/sale")
  })

  it("leaves root and absolute URLs alone", () => {
    expect(normalizePath("/")).toBe("/")
    expect(normalizePath("https://example.com/old")).toBe(
      "https://example.com/old"
    )
  })
})

describe("getRedirectCandidates", () => {
  it("covers trailing-slash and query permutations", () => {
    expect(getRedirectCandidates("/old/?utm=1")).toEqual([
      "/old/?utm=1",
      "/old?utm=1",
      "/old/",
      "/old",
    ])
  })

  it("does not invent a query when none was passed", () => {
    expect(getRedirectCandidates("/old/")).toEqual(["/old/", "/old"])
  })
})
