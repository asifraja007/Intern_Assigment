import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  createUsage: vi.fn(),
  updateUsage: vi.fn(),
  takeRateLimit: vi.fn(),
  reserveBudget: vi.fn(),
}))

vi.mock('@/lib/server/models/ai-usage', () => ({
  AIUsageModel: { create: mocks.createUsage, updateOne: mocks.updateUsage },
}))

vi.mock('@/lib/server/rate-limit', () => ({
  clientIp: () => '203.0.113.8',
  hashIp: async () => 'test-ip-hash',
  reserveDailyAIBudget: mocks.reserveBudget,
  takePersistentRateLimit: mocks.takeRateLimit,
}))

import { POST } from '../src/app/api/intake/route'

const validLine = {
  name: 'Support routing',
  model: 'anthropic:claude-sonnet-5-5',
  requests: 40_000,
  input: 1_500,
  output: 200,
  task: 'Classification & extraction',
  quality: 'Good enough is fine',
  prefix: 40,
  delay: 25,
  inferred: ['input', 'output'],
  missing: [],
}

function intakeRequest() {
  return new Request('http://localhost:5000/api/intake', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ description: 'We process 40,000 monthly support conversations with a repeated system prompt.' }),
  })
}

describe('Groq intake route', () => {
  beforeEach(() => {
    vi.stubEnv('GROQ_API_KEY', 'test-groq-key')
    mocks.createUsage.mockResolvedValue({})
    mocks.updateUsage.mockResolvedValue({})
    mocks.takeRateLimit.mockResolvedValue(true)
    mocks.reserveBudget.mockResolvedValue(true)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('sends a strict JSON-schema request to Groq and maps its mocked draft through validation', async () => {
    const mockedFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ lines: [validLine] }) } }],
    })))
    vi.stubGlobal('fetch', mockedFetch)

    const response = await POST(intakeRequest())

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ lines: [validLine] })
    expect(mockedFetch).toHaveBeenCalledWith('https://api.groq.com/openai/v1/chat/completions', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer test-groq-key' }),
    }))
    const init = mockedFetch.mock.calls[0]?.[1] as RequestInit
    const payload = JSON.parse(init.body as string) as Record<string, unknown>
    expect(payload).toMatchObject({
      model: 'openai/gpt-oss-20b',
      max_completion_tokens: 2_000,
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'workload_lines', strict: true },
      },
    })
    expect(payload).not.toHaveProperty('input')
  })

  it('returns a manual fallback when the Groq key is missing', async () => {
    vi.stubEnv('GROQ_API_KEY', '')
    const mockedFetch = vi.fn()
    vi.stubGlobal('fetch', mockedFetch)

    const response = await POST(intakeRequest())

    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: 'AI intake is unavailable in this deployment. You can use the manual calculator.' })
    expect(mockedFetch).not.toHaveBeenCalled()
  })

  it('returns a friendly manual fallback when Groq rate-limits the request', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 429 })))

    const response = await POST(intakeRequest())

    expect(response.status).toBe(429)
    expect(await response.json()).toEqual({ error: 'AI intake is temporarily busy. Please try again shortly, or use the manual calculator.' })
  })

  it('rejects a malformed Groq response without attempting a calculation', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: 'not-json' } }] }))))

    const response = await POST(intakeRequest())

    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({ error: 'AI intake returned an invalid draft. Please use the manual calculator.' })
  })
})
