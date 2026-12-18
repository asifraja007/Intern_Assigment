type Bucket = { hits: number; resetAt: number }

const buckets = new Map<string, Bucket>()
let spendDay = ''
let spentMicrousd = 0

/** A fail-closed in-process guard for local/dev use. Production routes also
 * reserve usage atomically through the Supabase migration before an LLM call. */
export function takeMemoryRateLimit(key: string, maxHits: number, windowMs: number) {
  const now = Date.now()
  const bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { hits: 1, resetAt: now + windowMs })
    return true
  }
  if (bucket.hits >= maxHits) return false
  bucket.hits += 1
  return true
}

export function reserveMemoryBudget(microusd: number) {
  const day = new Date().toISOString().slice(0, 10)
  if (spendDay !== day) {
    spendDay = day
    spentMicrousd = 0
  }
  if (spentMicrousd + microusd > 5_000_000) return false
  spentMicrousd += microusd
  return true
}

export function clientIp(request: Request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? request.headers.get('x-real-ip')
    ?? 'unknown'
}

export async function hashIp(ip: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip))
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
