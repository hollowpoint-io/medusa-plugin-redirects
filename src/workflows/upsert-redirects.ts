import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  upsertRedirectsStep,
  type RedirectSeed,
} from "./steps/upsert-redirects"

/**
 * Upsert redirects by from_path (single add from the admin form, or bulk).
 * Rollback-safe via the step's compensation.
 */
export const upsertRedirectsWorkflow = createWorkflow(
  "upsert-redirects",
  function (input: { redirects: RedirectSeed[] }) {
    const result = upsertRedirectsStep(input)
    return new WorkflowResponse(result)
  }
)

export default upsertRedirectsWorkflow
