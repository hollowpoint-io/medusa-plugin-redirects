import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  performUpsertRedirects,
  type RedirectSeed,
} from "../../lib/upsert-redirects"
import { REDIRECTS_MODULE } from "../../modules/redirects"
import type RedirectsModuleService from "../../modules/redirects/service"

export type { RedirectSeed }

/**
 * Idempotent upsert of Redirect rows keyed by `from_path`. Existing rows are
 * updated in place, new ones created. Compensation deletes only rows this step
 * created, so a rollback cannot wipe pre-existing redirects.
 */
export const upsertRedirectsStep = createStep(
  "upsert-redirects",
  async ({ redirects }: { redirects: RedirectSeed[] }, { container }) => {
    const service =
      container.resolve<RedirectsModuleService>(REDIRECTS_MODULE)
    const result = await performUpsertRedirects(service as any, redirects)
    return new StepResponse(
      {
        created: result.created,
        updated: result.updated,
        total: result.total,
      },
      result.createdIds
    )
  },
  async (createdIds, { container }) => {
    if (!createdIds?.length) return
    const service =
      container.resolve<RedirectsModuleService>(REDIRECTS_MODULE)
    await service.deleteRedirects(createdIds)
  }
)
