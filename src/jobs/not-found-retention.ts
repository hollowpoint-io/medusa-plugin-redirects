import type { ILockingModule, MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { notFoundWorkflow } from "../workflows/not-found"

export default async function notFoundRetention(container: MedusaContainer) {
  const runPrune = async () => {
    await notFoundWorkflow(container).run({ input: { action: "prune" } })
  }

  let locking: ILockingModule | null = null
  try {
    locking = container.resolve<ILockingModule>(Modules.LOCKING)
  } catch {
    locking = null
  }

  if (locking) {
    await locking.execute("redirects:not-found-retention", runPrune, {
      timeout: 60,
    })
    return
  }

  await runPrune()
}

export const config = { name: "not-found-retention", schedule: "17 3 * * *" }
