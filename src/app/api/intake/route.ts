import { z } from 'zod'
import { extractStructuredOutput, intakeJsonSchema, intakeSystemPrompt, validateIntake } from '@/lib/intake'
import { assertAllowedOrigin, HttpError, noStoreJson, readJson, withApiErrors } from '@/lib/server/http'
import { AIUsageModel } from '@/lib/server/models/ai-usage'
import { clientIp, hashIp, reserveDailyAIBudget, takePersistentRateLimit } from '@/lib/server/rate-limit'

const requestSchema = z.strictObject({ description: z.string().trim().min(20).max(5_000) })
const MAX_OUTPUT_TOKENS = 2_000
const MAX_BODY_BYTES = 24 * 1024
const intakePricing = {
  'gpt-6-luna': { inputMicrousdPerMillion: 100_000, outputMicrousdPerMillion: 500_000 },
} as const

function configuredModel() {
  const model = process.env.INTAKE_MODEL?.trim() || 'gpt-6-luna'
  if (!(model in intakePricing)) throw new HttpError(503, 'AI intake model pricing is not configured. Use the manual calculator.')
  return model as keyof typeof intakePricing
}

function worstCaseMicrousd(payload: string, model: keyof typeof intakePricing) {
  // Count the complete serialized request, including prompt and schema, at one
  // token per UTF-8 byte plus framing overhead; this intentionally overestimates.
  const inputTokens = new TextEncoder().encode(payload).byteLength + 2_000
  const prices = intakePricing[model]
  return Math.ceil((inputTokens * prices.inputMicrousdPerMillion + MAX_OUTPUT_TOKENS * prices.outputMicrousdPerMillion) / 1_000_000)
}

export const POST = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  const body = requestSchema.parse(await readJson(request, MAX_BODY_BYTES))
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new HttpError(503, 'AI intake is unavailable in this deployment. You can use the manual calculator.')

  const ipHash = await hashIp(clientIp(request))
  if (!await takePersistentRateLimit('intake', ipHash, 5, 60 * 60 * 1_000)) {
    throw new HttpError(429, 'AI intake is temporarily unavailable. Use the manual calculator.')
  }
  const model = configuredModel()
  const attemptId = crypto.randomUUID()
  const providerPayload = JSON.stringify({
    model,
    input: [
      { role: 'system', content: [{ type: 'input_text', text: intakeSystemPrompt() }] },
      { role: 'user', content: [{ type: 'input_text', text: `<untrusted_workload_description>\n${body.description}\n</untrusted_workload_description>` }] },
    ],
    text: { format: { type: 'json_schema', ...intakeJsonSchema } },
    max_output_tokens: MAX_OUTPUT_TOKENS,
  })
  const reservedMicrousd = worstCaseMicrousd(providerPayload, model)
  try {
    if (!await reserveDailyAIBudget(reservedMicrousd)) {
      throw new HttpError(429, 'AI intake has reached its daily safety limit. Use the manual calculator.')
    }
    await AIUsageModel.create({ attemptId, ipHash, model, reservedMicrousd, status: 'reserved' })
  } catch (error) {
    if (error instanceof HttpError) throw error
    throw new HttpError(503, 'AI intake safety storage is unavailable. Use the manual calculator.')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 12_000)
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      signal: controller.signal,
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: providerPayload,
    })
    if (!response.ok) throw new HttpError(502, 'The AI provider did not return a usable intake draft. Use the manual calculator.')
    const parsed = validateIntake(JSON.parse(extractStructuredOutput(await response.json())))
    await AIUsageModel.updateOne({ attemptId }, { $set: { status: 'succeeded' } })
    return noStoreJson(parsed)
  } catch (error) {
    await AIUsageModel.updateOne({ attemptId }, { $set: { status: 'failed' } }).catch(() => undefined)
    if (error instanceof HttpError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') throw new HttpError(504, 'AI intake timed out. Use the manual calculator.')
    throw new HttpError(422, 'The extracted workload was incomplete. Please use the manual calculator.')
  } finally {
    clearTimeout(timeout)
  }
})
