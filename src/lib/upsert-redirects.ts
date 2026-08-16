export type RedirectSeed = {
  from_path: string
  to_path: string
  status_code?: number
  is_active?: boolean
  source?: "shopify" | "manual" | "import"
  note?: string | null
}

export type RedirectRow = RedirectSeed & { id: string }

export type RedirectsWriter = {
  listRedirects: (filters: { from_path: string[] }) => Promise<RedirectRow[]>
  createRedirects: (rows: Omit<RedirectRow, "id">[]) => Promise<RedirectRow[]>
  updateRedirects: (rows: RedirectRow[]) => Promise<unknown>
  deleteRedirects: (ids: string[]) => Promise<unknown>
}

export async function performUpsertRedirects(
  service: RedirectsWriter,
  redirects: RedirectSeed[]
): Promise<{ created: number; updated: number; total: number; createdIds: string[] }> {
  const froms = redirects.map((r) => r.from_path)
  const existing = froms.length
    ? await service.listRedirects({ from_path: froms })
    : []
  const byFrom = new Map(existing.map((e) => [e.from_path, e]))

  const toRow = (r: RedirectSeed) => ({
    from_path: r.from_path,
    to_path: r.to_path,
    status_code: r.status_code ?? 301,
    is_active: r.is_active ?? true,
    source: r.source ?? "manual",
    note: r.note ?? null,
  })

  const toCreate = redirects.filter((r) => !byFrom.has(r.from_path))
  const toUpdate = redirects.filter((r) => byFrom.has(r.from_path))

  const created = toCreate.length
    ? await service.createRedirects(toCreate.map(toRow))
    : []

  if (toUpdate.length) {
    await service.updateRedirects(
      toUpdate.map((r) => ({ id: byFrom.get(r.from_path)!.id, ...toRow(r) }))
    )
  }

  return {
    created: toCreate.length,
    updated: toUpdate.length,
    total: redirects.length,
    createdIds: created.map((c) => c.id),
  }
}
