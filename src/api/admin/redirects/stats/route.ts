import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { computeRedirectStats } from "../../../../lib/stats"
import { REDIRECTS_MODULE } from "../../../../modules/redirects"
import type RedirectsModuleService from "../../../../modules/redirects/service"

/**
 * GET /admin/redirects/stats
 * Health summary for the admin Redirects page: totals + any 301-chains / loops
 * still present. Cheap enough to run on page load for a few-thousand-row table.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<RedirectsModuleService>(REDIRECTS_MODULE)

  const rows = await service.listRedirects(
    {},
    { take: 20000, select: ["from_path", "to_path", "is_active"] as any }
  )

  return res.json(
    computeRedirectStats(rows, service.options.primary_domain)
  )
}
