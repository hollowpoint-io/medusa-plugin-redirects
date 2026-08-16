import { model } from "@medusajs/framework/utils"

/**
 * One URL redirect (Shopify "URL Redirects" parity). Medusa core has no
 * redirects concept, so this module is the store of truth: the admin page
 * manages rows here and the storefront reads the active set to 301 old paths.
 *
 * `from_path` is the stable identity (unique, leading-slash relative path)
 * so imports/re-runs are idempotent. `to_path` is the destination (a relative
 * path, or an absolute URL for off-domain targets). Import tooling should
 * collapse chains to single hops; the stats endpoint reports any that remain.
 */
const Redirect = model.define("redirect", {
  id: model.id().primaryKey(),

  from_path: model.text().unique(),
  to_path: model.text(),
  status_code: model.number().default(301),

  is_active: model.boolean().default(true),
  source: model.enum(["shopify", "manual", "import"]).default("manual"),
  note: model.text().nullable(),
})

export default Redirect
