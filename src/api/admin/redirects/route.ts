import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { normalizePath } from "../../../lib/paths"
import { REDIRECTS_MODULE } from "../../../modules/redirects"
import type RedirectsModuleService from "../../../modules/redirects/service"
import { upsertRedirectsWorkflow } from "../../../workflows/upsert-redirects"

function asString(v: unknown): string | undefined {
  if (Array.isArray(v)) return v[0] as string
  return typeof v === "string" ? v : undefined
}

export { normalizePath }

/**
 * GET /admin/redirects?q=&status=active|inactive&limit=&offset=
 * Paginated + searchable list for the Redirects admin page.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<RedirectsModuleService>(REDIRECTS_MODULE)

  const q = asString(req.query.q)
  const status = asString(req.query.status)
  const limit = parseInt(asString(req.query.limit) ?? "20", 10)
  const offset = parseInt(asString(req.query.offset) ?? "0", 10)

  const filters: Record<string, unknown> = {}
  if (status === "active") filters.is_active = true
  if (status === "inactive") filters.is_active = false
  if (q) {
    filters.$or = [
      { from_path: { $ilike: `%${q}%` } },
      { to_path: { $ilike: `%${q}%` } },
    ]
  }

  const [redirects, count] = await service.listAndCountRedirects(filters, {
    take: limit,
    skip: offset,
    order: { from_path: "ASC" },
  })

  return res.json({ redirects, count, limit, offset })
}

type UpsertBody = {
  from_path?: string
  to_path?: string
  status_code?: number
  is_active?: boolean
  note?: string | null
}

/**
 * POST /admin/redirects
 * Create or update a single redirect (upsert by from_path).
 */
export async function POST(req: MedusaRequest<UpsertBody>, res: MedusaResponse) {
  const body = req.body ?? {}
  if (!body.from_path?.trim() || !body.to_path?.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "`from_path` and `to_path` are required"
    )
  }

  const from_path = normalizePath(body.from_path)
  const to_path = normalizePath(body.to_path)

  if (from_path === to_path) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A redirect cannot point to itself"
    )
  }

  await upsertRedirectsWorkflow(req.scope).run({
    input: {
      redirects: [
        {
          from_path,
          to_path,
          status_code: body.status_code ?? 301,
          is_active: body.is_active ?? true,
          source: "manual",
          note: body.note ?? null,
        },
      ],
    },
  })

  const service = req.scope.resolve<RedirectsModuleService>(REDIRECTS_MODULE)
  const [redirect] = await service.listRedirects({ from_path })
  return res.json({ redirect })
}
