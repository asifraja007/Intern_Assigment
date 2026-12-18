import { NextResponse } from 'next/server'
import { z } from 'zod'
import { clientIp, hashIp, takeMemoryRateLimit } from '@/lib/server/rate-limit'
import { supabaseConfig, supabaseRequest } from '@/lib/server/supabase'

const leadSchema = z.strictObject({
  reportId: z.string().uuid(),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  company: z.string().trim().min(1).max(120).optional(),
  jobRole: z.string().trim().min(1).max(100).optional(),
  spendBand: z.enum(['Under $50', '$50–$500', '$500–$2k', '$2k–$10k', '$10k+']).optional(),
})

export async function POST(request: Request) {
  try {
    const config = supabaseConfig()
    const ip = clientIp(request)
    let allowed: boolean
    if (config) {
      const limitResponse = await supabaseRequest('/rest/v1/rpc/take_rate_limit', {
        method: 'POST',
        body: JSON.stringify({ p_scope: 'lead', p_ip_hash: await hashIp(ip) }),
      })
      allowed = await limitResponse.json() as boolean
    } else {
      allowed = process.env.NODE_ENV !== 'production' && takeMemoryRateLimit(`lead:${ip}`, 5, 60 * 60 * 1_000)
    }
    if (!allowed) {
      return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 })
    }
    const lead = leadSchema.parse(await request.json())
    await supabaseRequest('/rest/v1/leads', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ report_id: lead.reportId, email: lead.email, company: lead.company, job_role: lead.jobRole, spend_band: lead.spendBand }),
    })
    const resendKey = process.env.RESEND_API_KEY
    const from = process.env.RESEND_FROM_EMAIL
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL
    if (resendKey && from && baseUrl) {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to: [lead.email],
          subject: 'Your TokenTrim report',
          html: `<p>Your saved TokenTrim report is ready.</p><p><a href="${baseUrl}/report/${lead.reportId}">Open your report</a></p>`,
        }),
      })
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    const message = error instanceof z.ZodError ? 'Please enter a valid email and report.' : 'Could not save your details.'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
