import { NextResponse } from 'next/server'
import { z } from 'zod'
import { intakeJsonSchema, intakeSystemPrompt, validateIntake } from '@/lib/intake'
import { clientIp, reserveMemoryBudget, takeMemoryRateLimit } from '@/lib/server/rate-limit'
import { supabaseConfig, supabaseRequest } from '@/lib/server/supabase'

const requestSchema = z.strictObject({ description: z.string().trim().min(20).max(5_000) })
const MAX_ATTEMPT_MICROUSD = 25_000

async function reserveAttempt(request: Request, attemptId: string) {
  const ip = clientIp(request)
  if (!takeMemoryRateLimit(`intake:${ip}`, 5, 60 * 60 * 1_000)) return false

  // The SQL RPC serializes the daily budget for deployed instances. Local
  // development deliberately uses the same $5 ceiling in memory.
  if (supabaseConfig()) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip))
    const ipHash = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
    const response = await supabaseRequest('/rest/v1/rpc/reserve_ai_attempt', {
      method: 'POST',
      body: JSON.stringify({ p_ip_hash: ipHash, p_attempt_id: attemptId, p_max_microusd: MAX_ATTEMPT_MICROUSD }),
    })
    return response.json() as Promise<boolean>
  }
  return reserveMemoryBudget(MAX_ATTEMPT_MICROUSD)
}

export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get('content-length') ?? 0)
    if (contentLength > 6_000) return NextResponse.json({ error: 'Description is too long.' }, { status: 413 })
    const body = requestSchema.parse(await request.json())
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'AI intake is unavailable in this deployment. You can use the manual calculator.' }, { status: 503 })
    }
    const attemptId = crypto.randomUUID()
    if (!await reserveAttempt(request, attemptId)) {
      return NextResponse.json({ error: 'AI intake is temporarily unavailable. Use the manual calculator.' }, { status: 429 })
    }
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 12_000)
    let response: Response
    try {
      response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        signal: controller.signal,
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.INTAKE_MODEL ?? 'gpt-4.1-mini',
          input: [
            { role: 'system', content: [{ type: 'input_text', text: intakeSystemPrompt() }] },
            { role: 'user', content: [{ type: 'input_text', text: body.description }] },
          ],
          text: { format: { type: 'json_schema', ...intakeJsonSchema } },
          max_output_tokens: 2_000,
        }),
      })
    } finally {
      clearTimeout(timeout)
    }
    if (!response.ok) throw new Error('The intake provider did not return a usable response.')
    const data = await response.json() as { output_text?: string }
    const result = validateIntake(JSON.parse(data.output_text ?? ''))
    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof z.ZodError
      ? 'The extracted workload was incomplete. Please use the manual calculator.'
      : 'AI intake could not complete. Please use the manual calculator.'
    return NextResponse.json({ error: message }, { status: 422 })
  }
}
