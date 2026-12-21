import {
  parseRedirectPagination,
  validateRedirectTarget,
} from "../pagination"

describe("parseRedirectPagination", () => {
  it("clamps invalid, negative, and excessive values", () => {
    expect(parseRedirectPagination({}, 20, 200)).toEqual({
      limit: 20,
      offset: 0,
    })
    expect(
      parseRedirectPagination({ limit: "NaN", offset: "-10" }, 50000, 50000)
    ).toEqual({ limit: 50000, offset: 0 })
    expect(
      parseRedirectPagination({ limit: "999999", offset: "40" }, 20, 200)
    ).toEqual({ limit: 200, offset: 40 })
  })
})

describe("validateRedirectTarget", () => {
  it("allows safe relative paths and clean https URLs", () => {
    expect(validateRedirectTarget("/collections/summer-sale/")).toBe(
      "/collections/summer-sale"
    )
    expect(validateRedirectTarget("https://example.com/landing")).toBe(
      "https://example.com/landing"
    )
  })

  it("rejects javascript, protocol-relative, credentialed, and reserved paths", () => {
    expect(() => validateRedirectTarget("javascript:alert(1)")).toThrow()
    expect(() => validateRedirectTarget("//evil.example/phish")).toThrow()
    expect(() => validateRedirectTarget("https://user:pass@example.com")).toThrow()
    expect(() => validateRedirectTarget("/admin/users")).toThrow()
  })
})
