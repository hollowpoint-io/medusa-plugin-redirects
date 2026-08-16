import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getRedirectCandidates } from "../../../lib/paths"
import { REDIRECTS_MODULE } from "../../../modules/redirects"
import type RedirectsModuleService from "../../../modules/redirects/service"

function asString(v: unknown): string | undefined {
  if (Array.isArray(v)) return v[0] as string
  return typeof v === "string" ? v : undefined
}

/**
 * GET /store/redirects
 * The active redirect set for the storefront to consume (Next.js middleware /
 * `redirects()` at build/deploy time — NOT a per-request DB lookup). Returns a
 * lean {from,to,status} list. Paginate with limit/offset for very large sets;
 * default returns everything active. Pass `path` for a single middleware lookup.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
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

  const limit = parseInt(asString(req.query.limit) ?? "50000", 10)
  const offset = parseInt(asString(req.query.offset) ?? "0", 10)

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
  })
}
