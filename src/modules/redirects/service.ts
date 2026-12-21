import { InjectManager, InjectTransactionManager, MedusaContext, MedusaError, MedusaService } from "@medusajs/framework/utils"
import type { Context } from "@medusajs/framework/types"
import Redirect from "./models/redirect"
import { NotFoundPath } from "./models/not-found-path"
import { observationPath, recentDailyCounts, referrerHostname } from "../../lib/not-found-policy"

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
  NotFoundPath,
}) {
  readonly options: RedirectsModuleOptions

  constructor(...args: unknown[]) {
    super(...(args as []))
    this.options = ((args[1] as RedirectsModuleOptions | undefined) ?? {})
  }

  @InjectManager()
  async observeNotFound(input: { path: unknown; referrer_hostname?: unknown }, @MedusaContext() context: Context = {}) {
    return this.observeNotFound_(input, context)
  }
  @InjectTransactionManager()
  protected async observeNotFound_(input: { path: unknown; referrer_hostname?: unknown }, @MedusaContext() context: Context = {}) {
    if (process.env.NOT_FOUND_INGEST_ENABLED !== "true") return { available: false, accepted: false }
    const path = observationPath(input.path)
    if (!path) return { available: true, accepted: false }
    const manager = context.transactionManager as { execute(sql: string, parameters: unknown[]): Promise<unknown> }
    await manager.execute("select pg_advisory_xact_lock(hashtextextended(?, 0))", ["redirect-observations"])
    const now = new Date()
    const [latest] = await this.listNotFoundPaths({}, { take: 1, order: { last_seen: "DESC" } }, context)
    if (latest && now.getTime() - new Date(latest.last_seen).getTime() < 250) return { available: true, accepted: false, limited: true }
    const [existing] = await this.listNotFoundPaths({ path }, { take: 1 }, context)
    if (existing && now.getTime() - new Date(existing.last_seen).getTime() < 10000) return { available: true, accepted: false, limited: true }
    const [, count] = await this.listAndCountNotFoundPaths({}, { take: 0 }, context)
    if (!existing && count >= 10000) return { available: true, accepted: false, limited: true }
    const daily = recentDailyCounts(existing?.daily_counts ?? {}, now)
    const today = now.toISOString().slice(0, 10)
    daily[today] = Math.min(10000, (daily[today] ?? 0) + 1)
    const data = { path, first_seen: existing?.first_seen ?? now, last_seen: now, referrer_hostname: referrerHostname(input.referrer_hostname) }
    if (existing) {
      await this.updateNotFoundPaths({ id: existing.id, ...data }, context)
      await manager.execute("update not_found_path set daily_counts = ?::jsonb, updated_at = now() where id = ?", [JSON.stringify(daily), existing.id])
    } else await this.createNotFoundPaths({ ...data, daily_counts: daily }, context)
    return { available: true, accepted: true }
  }

  @InjectManager()
  async pruneNotFound(@MedusaContext() context: Context = {}) { return this.pruneNotFound_(context) }
  @InjectTransactionManager()
  protected async pruneNotFound_(@MedusaContext() context: Context = {}) {
    const manager = context.transactionManager as { execute(sql: string, parameters: unknown[]): Promise<unknown> }
    await manager.execute("select pg_advisory_xact_lock(hashtextextended(?, 0))", ["redirect-observations"])
    const expired = await this.listNotFoundPaths({ last_seen: { $lt: new Date(Date.now() - 30 * 86400000) } }, { take: 10000 }, context)
    if (expired.length) await this.deleteNotFoundPaths(expired.map((row) => row.id), context)
    const current = await this.listNotFoundPaths({}, { take: 10000 }, context)
    for (const row of current) {
      const counts = recentDailyCounts(row.daily_counts)
      if (JSON.stringify(counts) !== JSON.stringify(row.daily_counts)) await manager.execute("update not_found_path set daily_counts = ?::jsonb, updated_at = now() where id = ?", [JSON.stringify(counts), row.id])
    }
    return { removed: expired.length }
  }

  @InjectManager()
  async setObservationState(id: string, state: "open" | "ignored" | "resolved", @MedusaContext() context: Context = {}) {
    const row = await this.retrieveNotFoundPath(id, {}, context)
    if (state === "resolved" && !(await this.listRedirects({ from_path: row.path, is_active: true }, { take: 1 }, context)).length) throw new MedusaError(MedusaError.Types.CONFLICT, "Apply a redirect for this source before marking it resolved")
    return this.updateNotFoundPaths({ id, state }, context)
  }
}

export default RedirectsModuleService
