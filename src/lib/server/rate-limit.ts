import 'server-only'
import { connectToMongo } from './mongodb'
import { DailyAIBudgetModel } from './models/daily-ai-budget'
import { RateLimitModel } from './models/rate-limit'

type Bucket = { hits: number; resetAt: number }

const buckets = new Map<string, Bucket>()
let spendDay = ''
let spentMicrousd = 0

/** Legacy in-process helper retained for isolated unit tests only. Production
 * routes use the persistent MongoDB limiter below and fail closed on storage errors. */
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

/**
 * A MongoDB-backed fixed-window limiter. A failed database request is allowed
 * to surface to the caller so security-sensitive routes can fail closed.
 */
export async function takePersistentRateLimit(scope: string, key: string, maxHits: number, windowMs: number) {
  await connectToMongo()
  const now = new Date()
  const windowStart = new Date(now.getTime() - windowMs)
  const available = await RateLimitModel.findOneAndUpdate(
    { scope, key, windowStart: { $gt: windowStart }, hits: { $lt: maxHits } },
    { $inc: { hits: 1 } },
    { new: true },
  ).lean()
  if (available) return true

  const reset = await RateLimitModel.findOneAndUpdate(
    { scope, key, windowStart: { $lte: windowStart } },
    { $set: { windowStart: now, hits: 1 } },
    { new: true },
  ).lean()
  if (reset) return true

  try {
    await RateLimitModel.create({ scope, key, windowStart: now, hits: 1 })
    return true
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      // A simultaneous first request won the insert. Its count is respected.
      const retry = await RateLimitModel.findOneAndUpdate(
        { scope, key, windowStart: { $gt: windowStart }, hits: { $lt: maxHits } },
        { $inc: { hits: 1 } },
        { new: true },
      ).lean()
      return Boolean(retry)
    }
    throw error
  }
}

/** Atomically reserves worst-case AI cost against the UTC daily $5 ceiling. */
export async function reserveDailyAIBudget(microusd: number, limitMicrousd = 5_000_000) {
  if (!Number.isSafeInteger(microusd) || microusd < 0 || microusd > limitMicrousd) return false
  await connectToMongo()
  const day = new Date().toISOString().slice(0, 10)
  const reservation = await DailyAIBudgetModel.findOneAndUpdate(
    { day, reservedMicrousd: { $lte: limitMicrousd - microusd } },
    { $inc: { reservedMicrousd: microusd } },
    { new: true },
  ).lean()
  if (reservation) return true
  try {
    await DailyAIBudgetModel.create({ day, reservedMicrousd: microusd })
    return true
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      const retry = await DailyAIBudgetModel.findOneAndUpdate(
        { day, reservedMicrousd: { $lte: limitMicrousd - microusd } },
        { $inc: { reservedMicrousd: microusd } },
        { new: true },
      ).lean()
      return Boolean(retry)
    }
    throw error
  }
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
