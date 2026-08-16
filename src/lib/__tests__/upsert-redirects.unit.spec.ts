import { performUpsertRedirects, type RedirectsWriter } from "../upsert-redirects"

function mockService(existing: { id: string; from_path: string }[] = []): RedirectsWriter & {
  created: unknown[]
  updated: unknown[]
  deleted: string[]
} {
  const created: unknown[] = []
  const updated: unknown[] = []
  const deleted: string[] = []
  return {
    created,
    updated,
    deleted,
    listRedirects: async () => existing as any,
    createRedirects: async (rows) => {
      created.push(...rows)
      return rows.map((r, i) => ({ id: `new_${i}`, ...r }))
    },
    updateRedirects: async (rows) => {
      updated.push(...rows)
    },
    deleteRedirects: async (ids) => {
      deleted.push(...ids)
    },
  }
}

describe("performUpsertRedirects", () => {
  it("creates missing rows and updates existing ones by from_path", async () => {
    const service = mockService([{ id: "r1", from_path: "/old" }])
    const result = await performUpsertRedirects(service, [
      { from_path: "/old", to_path: "/new" },
      { from_path: "/fresh", to_path: "/dest" },
    ])

    expect(result).toMatchObject({ created: 1, updated: 1, total: 2 })
    expect(result.createdIds).toEqual(["new_0"])
    expect(service.updated).toHaveLength(1)
    expect((service.updated[0] as { id: string }).id).toBe("r1")
  })

  it("compensation only needs the ids this call created", async () => {
    const service = mockService([{ id: "r1", from_path: "/old" }])
    const result = await performUpsertRedirects(service, [
      { from_path: "/old", to_path: "/new" },
      { from_path: "/fresh", to_path: "/dest" },
    ])
    await service.deleteRedirects(result.createdIds)
    expect(service.deleted).toEqual(["new_0"])
  })
})
