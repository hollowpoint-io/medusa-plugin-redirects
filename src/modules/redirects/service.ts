import { MedusaService } from "@medusajs/framework/utils"
import Redirect from "./models/redirect"

export type RedirectsModuleOptions = {
  /**
   * Hostname used when collapsing absolute `to_path` URLs to relative paths
   * for chain/loop detection. When unset, only relative destinations
   * participate in chain detection.
   */
  primary_domain?: string
}

class RedirectsModuleService extends MedusaService({
  Redirect,
}) {
  readonly options: RedirectsModuleOptions

  constructor(...args: unknown[]) {
    super(...(args as []))
    this.options = ((args[1] as RedirectsModuleOptions | undefined) ?? {})
  }
}

export default RedirectsModuleService
