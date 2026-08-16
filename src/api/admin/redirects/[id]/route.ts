import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { deleteRedirectsWorkflow } from "../../../../workflows/delete-redirects"

/**
 * DELETE /admin/redirects/:id
 */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  await deleteRedirectsWorkflow(req.scope).run({ input: { ids: [id] } })
  return res.json({ id, object: "redirect", deleted: true })
}
