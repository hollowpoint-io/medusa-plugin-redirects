import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import type RedirectsModuleService from "../modules/redirects/service"

type Input = { action: "observe"; path: unknown; referrer_hostname?: unknown } | { action: "prune" } | { action: "state"; id: string; state: "open" | "ignored" | "resolved" }
const notFoundStep = createStep("redirect-not-found", async (input: Input, { container }): Promise<StepResponse<Record<string, unknown>>> => {
  const service = container.resolve<RedirectsModuleService>("redirects")
  if (input.action === "observe") return new StepResponse(await service.observeNotFound(input))
  if (input.action === "prune") return new StepResponse(await service.pruneNotFound())
  await service.setObservationState(input.id, input.state)
  return new StepResponse({ updated: true })
})
export const notFoundWorkflow = createWorkflow({ name: "redirect-not-found", store: false }, function (input: Input) {
  return new WorkflowResponse(notFoundStep(input))
})
