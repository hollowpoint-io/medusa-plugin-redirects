import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parseRedirectPagination } from "../../../../lib/pagination"
import { REDIRECTS_MODULE } from "../../../../modules/redirects"
import type RedirectsModuleService from "../../../../modules/redirects/service"

const ALLOWED_STATES = new Set(["open", "ignored", "resolved"])

function asString(v: unknown): string | undefined {
  if (Array.isArray(v)) return v[0] as string
  return typeof v === "string" ? v : undefined
}

/**
 * GET /admin/redirects/not-found?state=open|ignored|resolved&limit=&offset=
 * Lists captured storefront 404 observations (enabled via NOT_FOUND_INGEST_ENABLED=true).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<RedirectsModuleService>(REDIRECTS_MODULE)
  const state = asString(req.query.state) ?? "open"
  const { limit, offset } = parseRedirectPagination(
    {
      limit: asString(req.query.limit),
      offset: asString(req.query.offset),
    },
    25,
    200
  )

  const filters: Record<string, unknown> = {}
  if (ALLOWED_STATES.has(state)) {
    filters.state = state
  }

  const [observations, count] = await service.listAndCountNotFoundPaths(
    filters,
    {
      take: limit,
      skip: offset,
      order: { last_seen: "DESC" },
    }
  )

  return res.json({
    ingest_enabled: process.env.NOT_FOUND_INGEST_ENABLED === "true",
    observations,
    count,
    limit,
    offset,
  })
}
