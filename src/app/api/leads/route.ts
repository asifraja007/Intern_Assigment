import { z } from 'zod'
import { assertAllowedOrigin, HttpError, noStoreJson, readJson, withApiErrors } from '@/lib/server/http'
import { getReportRecord, isPublicReportId } from '@/lib/server/public-report'
import { LeadModel } from '@/lib/server/models/lead'
import { clientIp, hashIp, takePersistentRateLimit } from '@/lib/server/rate-limit'

const leadSchema = z.strictObject({
  reportId: z.string().refine(isPublicReportId, 'Choose a valid saved report.'),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  company: z.string().trim().min(1).max(120).optional(),
  jobRole: z.string().trim().min(1).max(100).optional(),
  spendBand: z.enum(['Under $50', '$50–$500', '$500–$2k', '$2k–$10k', '$10k+']).optional(),
})

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] ?? character)
}

function summaryEmail(input: { reportId: string; current: number; optimised: number; savings: number; recommendations: string[]; baseUrl: string }) {
  const reportUrl = `${input.baseUrl}/report/${input.reportId}`
  const recommendations = input.recommendations.length ? `<ul>${input.recommendations.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : '<p>No lower-cost eligible model change was selected.</p>'
  return `<!doctype html><html><body style="margin:0;background:#f5f7fb;color:#172033;font:16px Arial,sans-serif"><main style="max-width:620px;margin:32px auto;padding:32px;background:#fff;border-radius:16px"><p style="margin:0;color:#5b55dc;font-weight:700">TOKENTRIM AI</p><h1 style="margin:12px 0">Your cost plan is ready.</h1><table style="width:100%;border-collapse:collapse"><tr><td style="padding:10px 0">Current monthly cost</td><td style="text-align:right">$${input.current.toFixed(2)}</td></tr><tr><td style="padding:10px 0">Optimised monthly cost</td><td style="text-align:right">$${input.optimised.toFixed(2)}</td></tr><tr><td style="padding:10px 0;font-weight:700">Monthly savings</td><td style="text-align:right;font-weight:700">$${input.savings.toFixed(2)}</td></tr><tr><td style="padding:10px 0">Annual savings</td><td style="text-align:right">$${(input.savings * 12).toFixed(2)}</td></tr></table><h2>Recommended model changes</h2>${recommendations}<p style="margin-top:28px"><a href="${escapeHtml(reportUrl)}" style="display:inline-block;padding:12px 18px;background:#514bc4;color:#fff;border-radius:8px;text-decoration:none">Open your privacy-safe report</a></p><p style="color:#667085;font-size:13px">These estimates use the saved pricing snapshot. Validate quality with your own evaluations before changing production traffic.</p></main></body></html>`
}

export const POST = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  const ipHash = await hashIp(clientIp(request))
  if (!await takePersistentRateLimit('lead', ipHash, 5, 60 * 60 * 1_000)) {
    throw new HttpError(429, 'Too many attempts. Try again later.')
  }
  const input = leadSchema.parse(await readJson(request, 16 * 1024))
  const report = await getReportRecord(input.reportId)
  if (!report) throw new HttpError(404, 'The saved report was not found.')

  let lead
  try {
    lead = await LeadModel.create({
      reportId: report._id,
      email: input.email,
      company: input.company,
      jobRole: input.jobRole,
      spendBand: input.spendBand,
      deliveryStatus: 'pending',
    })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      throw new HttpError(409, 'This report has already been requested for that email address.')
    }
    throw error
  }

  const resendKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.RESEND_FROM_EMAIL?.trim()
  if (!resendKey || !from) {
    await LeadModel.updateOne({ _id: lead._id }, { $set: { deliveryStatus: 'not_configured' } })
    return noStoreJson({ saved: true, emailStatus: 'not_configured', message: 'Your report request was saved, but transactional email is not configured.' }, { status: 202 })
  }

  await LeadModel.updateOne({ _id: lead._id }, { $set: { deliveryStatus: 'sending' } })
  const origin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') ?? new URL(request.url).origin
  const recommendations = report.lines
    .filter((line) => line.modelKey !== line.recommendedKey)
    .map((line) => `${line.modelKey} → ${line.recommendedKey}`)
  let response: Response
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(12_000),
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `report-lead/${lead._id.toString()}` },
      body: JSON.stringify({
        from,
        to: [input.email],
        subject: 'Your TokenTrim report',
        html: summaryEmail({ reportId: input.reportId, current: report.currentUsd, optimised: report.optimisedUsd, savings: report.monthlySavingsUsd, recommendations, baseUrl: origin }),
      }),
    })
  } catch {
    await LeadModel.updateOne({ _id: lead._id }, { $set: { deliveryStatus: 'failed', deliveryError: 'Provider request failed or timed out; delivery is unknown.' } })
    return noStoreJson({ saved: true, emailStatus: 'failed', message: 'Your report was saved, but email delivery could not be confirmed.' }, { status: 502 })
  }
  const providerBody = await response.json().catch(() => null) as { id?: string; message?: string } | null
  if (!response.ok || !providerBody?.id) {
    await LeadModel.updateOne({ _id: lead._id }, { $set: { deliveryStatus: 'failed', deliveryError: 'Provider rejected the request.' } })
    return noStoreJson({ saved: true, emailStatus: 'failed', message: 'Your report was saved, but the email provider could not accept delivery.' }, { status: 502 })
  }
  await LeadModel.updateOne({ _id: lead._id }, { $set: { deliveryStatus: 'accepted', providerMessageId: providerBody.id } })
  return noStoreJson({ saved: true, emailStatus: 'accepted', message: 'Your report email was accepted for delivery.' }, { status: 202 })
})
