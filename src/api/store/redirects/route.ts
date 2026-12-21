import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parseRedirectPagination } from "../../../lib/pagination"
import { getRedirectCandidates } from "../../../lib/paths"
import { REDIRECTS_MODULE } from "../../../modules/redirects"
import type RedirectsModuleService from "../../../modules/redirects/service"

function asString(v: unknown): string | undefined {
  if (Array.isArray(v)) return v[0] as string
  return typeof v === "string" ? v : undefined
}

const MAX_STORE_LIMIT = 50_000

/**
 * GET /store/redirects
 * The active redirect set for the storefront to consume (Next.js middleware /
 * `redirects()` at build/deploy time — NOT a per-request DB lookup). Returns a
 * lean {from,to,status} list. Paginate with limit/offset (limit clamped to
 * 1..50000). Pass `path` for a single middleware lookup.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const service = req.scope.resolve<RedirectsModuleService>(REDIRECTS_MODULE)
  const path = asString(req.query.path)

  if (path) {
    const candidates = getRedirectCandidates(path)
    const rows = candidates.length
      ? await service.listRedirects({
          from_path: candidates,
          is_active: true,
        })
      : []
    const byFrom = new Map(rows.map((r) => [r.from_path, r]))
    const redirect = candidates
      .map((candidate) => byFrom.get(candidate))
      .find(Boolean)

    return res.json({
      redirect: redirect
        ? {
            from: redirect.from_path,
            to: redirect.to_path,
            status: redirect.status_code,
          }
        : null,
    })
  }

  const { limit, offset } = parseRedirectPagination(
    {
      limit: asString(req.query.limit),
      offset: asString(req.query.offset),
    },
    MAX_STORE_LIMIT,
    MAX_STORE_LIMIT
  )

  const [rows, count] = await service.listAndCountRedirects(
    { is_active: true },
    { take: limit, skip: offset, order: { from_path: "ASC" } }
  )

  return res.json({
    redirects: rows.map((r) => ({
      from: r.from_path,
      to: r.to_path,
      status: r.status_code,
    })),
    count,
    limit,
    offset,
  })
}
