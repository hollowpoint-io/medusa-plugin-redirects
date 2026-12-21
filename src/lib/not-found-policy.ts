import { publicRedirectPath } from "./merchant-policy"

export function observationPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 512 || /[?#]/.test(value)) return null
  try {
    const path = publicRedirectPath(value, true)
    const decoded = decodeURIComponent(path)
    if (/(?:^|\/)(?:customers?|orders?|carts?|payments?|sessions?|tokens?|login|logout|sign-in|sign-up|reset-password|password-reset|callback|webhooks?|uploads?)(?:\/|$)/i.test(decoded) || /@|%40/i.test(path)) return null
    return path
  } catch { return null }
}
export function referrerHostname(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 253 || /^[\d.]+$/.test(value) || !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(value)) return null
  return value.toLowerCase()
}
export function recentDailyCounts(value: Record<string, unknown>, now = new Date()): Record<string, number> {
  const cutoff = new Date(now.getTime() - 29 * 86400000).toISOString().slice(0, 10)
  const today = now.toISOString().slice(0, 10)
  return Object.fromEntries(Object.entries(value).filter(([day, count]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= cutoff && day <= today && typeof count === "number" && count >= 0).map(([day, count]) => [day, Math.min(10000, Number(count))]))
}
