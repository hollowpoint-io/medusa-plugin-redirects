import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { publicRedirectPath } from "../../../../lib/merchant-policy"
import {
  ALLOWED_REDIRECT_STATUSES,
  validateRedirectTarget,
} from "../../../../lib/pagination"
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

const MAX_BULK_ROWS = 5_000
const ALLOWED_SOURCES = new Set(["shopify", "manual", "import"])

/**
 * POST /admin/redirects/bulk
 * Bulk upsert redirects. Validates paths, status codes, and drops self-referential
 * or invalid rows. Idempotent by from_path.
 */
export async function POST(req: MedusaRequest<ImportBody>, res: MedusaResponse) {
  const rows = Array.isArray(req.body?.redirects) ? req.body!.redirects! : []
  if (rows.length > MAX_BULK_ROWS) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `At most ${MAX_BULK_ROWS} redirects may be imported per request`
    )
  }

  const requestedSource = req.body?.source ?? "import"
  const source = (
    ALLOWED_SOURCES.has(requestedSource) ? requestedSource : "import"
  ) as "shopify" | "manual" | "import"

  const byFrom = new Map<
    string,
    {
      from_path: string
      to_path: string
      status_code: number
      is_active: boolean
      source: "shopify" | "manual" | "import"
      note: string | null
    }
  >()

  for (const r of rows) {
    if (!r || typeof r.from_path !== "string" || typeof r.to_path !== "string") {
      continue
    }
    const statusCode = r.status_code ?? 301
    if (!ALLOWED_REDIRECT_STATUSES.has(statusCode)) {
      continue
    }
    try {
      const from_path = publicRedirectPath(r.from_path, true)
      const to_path = validateRedirectTarget(r.to_path)
      if (from_path === to_path) continue
      const note =
        typeof r.note === "string" ? r.note.trim().slice(0, 500) || null : null
      byFrom.set(from_path, {
        from_path,
        to_path,
        status_code: statusCode,
        is_active: r.is_active ?? true,
        source,
        note,
      })
    } catch {
      continue
    }
  }

  const cleaned = Array.from(byFrom.values())
  if (!cleaned.length) {
    return res.json({ created: 0, updated: 0, total: 0, skipped: rows.length })
  }

  const { result } = await upsertRedirectsWorkflow(req.scope).run({
    input: { redirects: cleaned },
  })

  return res.json({ ...result, skipped: rows.length - cleaned.length })
}
