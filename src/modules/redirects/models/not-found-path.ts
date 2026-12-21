import { model } from "@medusajs/framework/utils"

export const NotFoundPath = model.define("not_found_path", {
  id: model.id({ prefix: "nfpath" }).primaryKey(),
  path: model.text().unique(),
  daily_counts: model.json(),
  first_seen: model.dateTime(),
  last_seen: model.dateTime(),
  referrer_hostname: model.text().nullable(),
  state: model.enum(["open", "ignored", "resolved"]).default("open"),
}).indexes([{ on: ["last_seen"] }, { on: ["state", "last_seen"] }])
