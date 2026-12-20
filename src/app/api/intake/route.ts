import { z } from 'zod'
import { extractStructuredOutput, intakeJsonSchema, intakeSystemPrompt, validateIntake } from '@/lib/intake'
import { assertAllowedOrigin, HttpError, noStoreJson, readJson, withApiErrors } from '@/lib/server/http'
import { AIUsageModel } from '@/lib/server/models/ai-usage'
import { clientIp, hashIp, reserveDailyAIBudget, takePersistentRateLimit } from '@/lib/server/rate-limit'

const requestSchema = z.strictObject({ description: z.string().trim().min(20).max(5_000) })
const MAX_OUTPUT_TOKENS = 2_000
const MAX_BODY_BYTES = 24 * 1024
const GROQ_INTAKE_MODEL = 'openai/gpt-oss-20b'
const GROQ_INPUT_MICROUSD_PER_MILLION = 170_000
const GROQ_OUTPUT_MICROUSD_PER_MILLION = 360_000

function worstCaseMicrousd(payload: string) {
  // Count the complete serialized request, including prompt and schema, at one
  // token per UTF-8 byte plus framing overhead; this intentionally overestimates.
  const inputTokens = new TextEncoder().encode(payload).byteLength + 2_000
  return Math.ceil((inputTokens * GROQ_INPUT_MICROUSD_PER_MILLION + MAX_OUTPUT_TOKENS * GROQ_OUTPUT_MICROUSD_PER_MILLION) / 1_000_000)
}

export const POST = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  const body = requestSchema.parse(await readJson(request, MAX_BODY_BYTES))
  const apiKey = process.env.GROQ_API_KEY?.trim()
  if (!apiKey) throw new HttpError(503, 'AI intake is unavailable in this deployment. You can use the manual calculator.')

  const ipHash = await hashIp(clientIp(request))
  if (!await takePersistentRateLimit('intake', ipHash, 5, 60 * 60 * 1_000)) {
    throw new HttpError(429, 'AI intake is temporarily unavailable. Use the manual calculator.')
  }
  const attemptId = crypto.randomUUID()
  const providerPayload = JSON.stringify({
    model: GROQ_INTAKE_MODEL,
    messages: [
      { role: 'system', content: intakeSystemPrompt() },
      { role: 'user', content: `<untrusted_workload_description>\n${body.description}\n</untrusted_workload_description>` },
    ],
    response_format: { type: 'json_schema', json_schema: intakeJsonSchema },
    max_completion_tokens: MAX_OUTPUT_TOKENS,
  })
  const reservedMicrousd = worstCaseMicrousd(providerPayload)
  try {
    if (!await reserveDailyAIBudget(reservedMicrousd)) {
      throw new HttpError(429, 'AI intake has reached its daily safety limit. Use the manual calculator.')
    }
    await AIUsageModel.create({ attemptId, ipHash, model: GROQ_INTAKE_MODEL, reservedMicrousd, status: 'reserved' })
  } catch (error) {
    if (error instanceof HttpError) throw error
    throw new HttpError(503, 'AI intake safety storage is unavailable. Use the manual calculator.')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 12_000)
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: providerPayload,
    })
    if (response.status === 429) throw new HttpError(429, 'AI intake is temporarily busy. Please try again shortly, or use the manual calculator.')
    if (!response.ok) throw new HttpError(503, 'AI intake is temporarily unavailable. You can use the manual calculator.')

    let parsed
    try {
      parsed = validateIntake(JSON.parse(extractStructuredOutput(await response.json())))
    } catch {
      throw new HttpError(422, 'AI intake returned an invalid draft. Please use the manual calculator.')
    }
    await AIUsageModel.updateOne({ attemptId }, { $set: { status: 'succeeded' } })
    return noStoreJson(parsed)
  } catch (error) {
    await AIUsageModel.updateOne({ attemptId }, { $set: { status: 'failed' } }).catch(() => undefined)
    if (error instanceof HttpError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') throw new HttpError(504, 'AI intake timed out. Use the manual calculator.')
    throw new HttpError(503, 'AI intake is temporarily unavailable. You can use the manual calculator.')
  } finally {
    clearTimeout(timeout)
  }
})
