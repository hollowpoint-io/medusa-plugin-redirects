import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { REDIRECTS_MODULE } from "../modules/redirects"
import type RedirectsModuleService from "../modules/redirects/service"

const deleteRedirectsStep = createStep(
  "delete-redirects",
  async ({ ids }: { ids: string[] }, { container }) => {
    const service =
      container.resolve<RedirectsModuleService>(REDIRECTS_MODULE)
    const rows = ids.length ? await service.listRedirects({ id: ids }) : []
    if (ids.length) await service.deleteRedirects(ids)
    return new StepResponse({ deleted: ids.length }, rows)
  },
  async (rows, { container }) => {
    if (!rows?.length) return
    const service =
      container.resolve<RedirectsModuleService>(REDIRECTS_MODULE)
    await service.createRedirects(
      rows.map((r) => ({
        from_path: r.from_path,
        to_path: r.to_path,
        status_code: r.status_code,
        is_active: r.is_active,
        source: r.source,
        note: r.note,
      })) as any
    )
  }
)

/** Delete redirects by id (rollback-safe). */
export const deleteRedirectsWorkflow = createWorkflow(
  "delete-redirects",
  function (input: { ids: string[] }) {
    const result = deleteRedirectsStep(input)
    return new WorkflowResponse(result)
  }
)

export default deleteRedirectsWorkflow
