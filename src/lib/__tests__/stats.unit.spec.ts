import { computeRedirectStats } from "../stats"

describe("computeRedirectStats", () => {
  it("counts a two-hop chain and a self-loop", () => {
    const stats = computeRedirectStats([
      { from_path: "/a", to_path: "/b", is_active: true },
      { from_path: "/b", to_path: "/c", is_active: true },
      { from_path: "/loop", to_path: "/loop", is_active: true },
      { from_path: "/home", to_path: "/", is_active: false },
    ])

    expect(stats).toMatchObject({
      total: 4,
      active: 3,
      inactive: 1,
      to_homepage: 1,
      chained: 2,
      loops: 1,
    })
  })

  it("collapses same-domain absolute targets only when primary_domain is set", () => {
    const rows = [
      {
        from_path: "/old",
        to_path: "https://shop.example.com/new",
        is_active: true,
      },
      { from_path: "/new", to_path: "/final", is_active: true },
    ]

    expect(computeRedirectStats(rows).chained).toBe(0)
    expect(
      computeRedirectStats(rows, "example.com").chained
    ).toBe(1)
  })
})
