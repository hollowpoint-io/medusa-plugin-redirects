import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { normalizePath } from "../../../../lib/paths"
import { upsertRedirectsWorkflow } from "../../../../workflows/upsert-redirects"

type ImportRow = {
  from_path: string
  to_path: string
  status_code?: number
  is_active?: boolean
  note?: string | null
}

type ImportBody = {
  redirects?: ImportRow[]
  source?: "shopify" | "manual" | "import"
}

/**
 * POST /admin/redirects/bulk
 * Bulk upsert redirects. Normalizes paths and drops self-referential rows.
 * Idempotent by from_path.
 */
export async function POST(req: MedusaRequest<ImportBody>, res: MedusaResponse) {
  const rows = Array.isArray(req.body?.redirects) ? req.body!.redirects! : []
  const source = req.body?.source ?? "import"

  const cleaned = rows
    .map((r) => ({
      from_path: normalizePath(r.from_path ?? ""),
      to_path: normalizePath(r.to_path ?? ""),
      status_code: r.status_code ?? 301,
      is_active: r.is_active ?? true,
      source,
      note: r.note ?? null,
    }))
    .filter((r) => r.from_path && r.to_path && r.from_path !== r.to_path)

  if (!cleaned.length) {
    return res.json({ created: 0, updated: 0, total: 0, skipped: rows.length })
  }

  const { result } = await upsertRedirectsWorkflow(req.scope).run({
    input: { redirects: cleaned },
  })

  return res.json({ ...result, skipped: rows.length - cleaned.length })
}
