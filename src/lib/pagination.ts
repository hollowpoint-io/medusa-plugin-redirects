import { MedusaError } from "@medusajs/framework/utils"
import { publicRedirectPath } from "./merchant-policy"

export const ALLOWED_REDIRECT_STATUSES = new Set([301, 302, 307, 308])

export function parseRedirectPagination(
  query: { limit?: string; offset?: string },
  defaultLimit: number,
  maxLimit: number
): { limit: number; offset: number } {
  const rawLimit =
    query.limit !== undefined ? Number.parseInt(query.limit, 10) : NaN
  const rawOffset =
    query.offset !== undefined ? Number.parseInt(query.offset, 10) : NaN

  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(rawLimit, maxLimit)
      : defaultLimit
  const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? rawOffset : 0

  return { limit, offset }
}

/**
 * Validate a redirect destination: accepts safe same-store relative paths
 * (via publicRedirectPath) or explicit http(s) URLs. Rejects javascript:,
 * data:, protocol-relative //, control characters, and reserved admin paths.
 */
export function validateRedirectTarget(value: string): string {
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 2048 || /[\x00-\x20\x7f]/.test(trimmed)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Invalid redirect destination"
    )
  }
  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL
    try {
      parsed = new URL(trimmed)
    } catch {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Invalid redirect destination URL"
      )
    }
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.username ||
      parsed.password
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "External redirects must use clean http(s) URLs without credentials"
      )
    }
    return trimmed
  }
  return publicRedirectPath(trimmed, false)
}
