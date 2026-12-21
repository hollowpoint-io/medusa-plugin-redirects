import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { notFoundWorkflow } from "../../../workflows/not-found"

const Observation = z.object({ path: z.string().max(512), referrer_hostname: z.string().max(253).nullable().optional() }).strict()
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const parsed = Observation.safeParse(req.body)
  res.setHeader("Cache-Control", "no-store")
  if (!parsed.success) return res.status(400).json({ message: "Only a public pathname and optional referrer hostname are accepted" })
  const { result } = await notFoundWorkflow(req.scope).run({ input: { action: "observe", ...parsed.data } })
  return res.json(result)
}
