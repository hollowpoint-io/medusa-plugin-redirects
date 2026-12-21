import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { notFoundWorkflow } from "../../../../../workflows/not-found"

const ALLOWED_STATES = new Set(["open", "ignored", "resolved"])

/**
 * POST /admin/redirects/not-found/:id
 * Update the triage state of a captured 404 observation.
 */
export async function POST(
  req: MedusaRequest<{ state?: string }>,
  res: MedusaResponse
) {
  const state = req.body?.state
  if (typeof state !== "string" || !ALLOWED_STATES.has(state)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "state must be open, ignored, or resolved"
    )
  }

  const { result } = await notFoundWorkflow(req.scope).run({
    input: {
      action: "state",
      id: req.params.id,
      state: state as "open" | "ignored" | "resolved",
    },
  })

  return res.json(result)
}
