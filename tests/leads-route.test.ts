import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  createLead: vi.fn(),
  getReport: vi.fn(),
  takeRateLimit: vi.fn(),
  updateLead: vi.fn(),
}))

vi.mock('@/lib/server/models/lead', () => ({
  LeadModel: { create: mocks.createLead, updateOne: mocks.updateLead },
}))

vi.mock('@/lib/server/public-report', () => ({
  getReportRecord: mocks.getReport,
  isPublicReportId: () => true,
}))

vi.mock('@/lib/server/rate-limit', () => ({
  clientIp: () => '203.0.113.8',
  hashIp: async () => 'test-ip-hash',
  takePersistentRateLimit: mocks.takeRateLimit,
}))

import { POST } from '../src/app/api/leads/route'

const report = {
  _id: { toString: () => 'report-record-123' },
  currentUsd: 120,
  optimisedUsd: 80,
  monthlySavingsUsd: 40,
  lines: [{ modelKey: 'openai:gpt-6-luna', recommendedKey: 'groq:gpt-oss-20b' }],
}

function leadRequest() {
  return new Request('http://localhost:5000/api/leads', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ reportId: 'public-report-123', email: 'reader@example.test' }),
  })
}

describe('Resend report-email route', () => {
  beforeEach(() => {
    mocks.createLead.mockResolvedValue({ _id: { toString: () => 'lead-record-123' } })
    mocks.getReport.mockResolvedValue(report)
    mocks.takeRateLimit.mockResolvedValue(true)
    mocks.updateLead.mockResolvedValue({})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('persists the lead and returns a friendly status without calling Resend when credentials are blank', async () => {
    vi.stubEnv('RESEND_API_KEY', '   ')
    vi.stubEnv('RESEND_FROM_EMAIL', '')
    const mockedFetch = vi.fn()
    vi.stubGlobal('fetch', mockedFetch)

    const response = await POST(leadRequest())

    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({
      saved: true,
      emailStatus: 'not_configured',
      message: 'Your report request was saved, but transactional email is not configured.',
    })
    expect(mockedFetch).not.toHaveBeenCalled()
    expect(mocks.updateLead).toHaveBeenCalledWith(expect.anything(), { $set: { deliveryStatus: 'not_configured' } })
  })

  it('submits one idempotent request to Resend and records provider acceptance', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-resend-key')
    vi.stubEnv('RESEND_FROM_EMAIL', 'TokenTrim <reports@example.test>')
    const mockedFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'email-provider-id' })))
    vi.stubGlobal('fetch', mockedFetch)

    const response = await POST(leadRequest())

    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({
      saved: true,
      emailStatus: 'accepted',
      message: 'Your report email was accepted for delivery.',
    })
    expect(mockedFetch).toHaveBeenCalledWith('https://api.resend.com/emails', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({
        Authorization: 'Bearer test-resend-key',
        'Idempotency-Key': 'report-lead/lead-record-123',
      }),
    }))
    const init = mockedFetch.mock.calls[0]?.[1] as RequestInit
    expect(JSON.parse(init.body as string)).toMatchObject({
      from: 'TokenTrim <reports@example.test>',
      to: ['reader@example.test'],
      subject: 'Your TokenTrim report',
    })
    expect(mocks.updateLead).toHaveBeenLastCalledWith(expect.anything(), {
      $set: { deliveryStatus: 'accepted', providerMessageId: 'email-provider-id' },
    })
  })

  it('records an honest failed status when Resend rejects a request', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-resend-key')
    vi.stubEnv('RESEND_FROM_EMAIL', 'TokenTrim <reports@example.test>')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'sender is not verified' }), { status: 403 })))

    const response = await POST(leadRequest())

    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({
      saved: true,
      emailStatus: 'failed',
      message: 'Your report was saved, but the email provider could not accept delivery.',
    })
    expect(mocks.updateLead).toHaveBeenLastCalledWith(expect.anything(), {
      $set: { deliveryStatus: 'failed', deliveryError: 'Provider rejected the request.' },
    })
  })
})
