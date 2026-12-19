/**
 * Origins permitted to call the API from a different site. `NEXT_PUBLIC_APP_URL`
 * is included so a canonical frontend can be hosted separately from its API.
 * Additional origins must be exact, comma-separated origins (scheme + host +
 * optional port) in `CORS_ALLOWED_ORIGINS`.
 */
function normaliseOrigin(value: string | undefined) {
  if (!value?.trim()) return null
  try {
    return new URL(value.trim()).origin
  } catch {
    return null
  }
}

function configuredOrigins() {
  return new Set(
    [
      process.env.NEXT_PUBLIC_APP_URL,
      ...((process.env.CORS_ALLOWED_ORIGINS ?? '').split(',')),
    ]
      .map(normaliseOrigin)
      .filter((origin): origin is string => origin !== null),
  )
}

/** True when an Origin header is the API's own origin or an explicit allowlist entry. */
export function isAllowedApiOrigin(origin: string | null, requestUrl: string) {
  const normalisedOrigin = normaliseOrigin(origin ?? undefined)
  if (!normalisedOrigin) return false

  return normalisedOrigin === normaliseOrigin(requestUrl) || configuredOrigins().has(normalisedOrigin)
}

export const corsHeaders = {
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
}
