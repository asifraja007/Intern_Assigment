import { z } from 'zod'
import { assertAllowedOrigin, HttpError, noStoreJson, readJson, withApiErrors } from '@/lib/server/http'
import { getReportRecord, isPublicReportId } from '@/lib/server/public-report'
import { PriceAlertModel } from '@/lib/server/models/price-alert'
import { clientIp, hashIp, takePersistentRateLimit } from '@/lib/server/rate-limit'

const requestSchema = z.strictObject({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  reportId: z.string().refine(isPublicReportId).optional(),
  consent: z.literal(true),
})

export const POST = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  if (!await takePersistentRateLimit('price-alert', await hashIp(clientIp(request)), 5, 60 * 60 * 1_000)) {
    throw new HttpError(429, 'Too many attempts. Try again later.')
  }
  const input = requestSchema.parse(await readJson(request, 8_192))
  const report = input.reportId ? await getReportRecord(input.reportId) : null
  if (input.reportId && !report) throw new HttpError(404, 'The saved report was not found.')
  try {
    await PriceAlertModel.create({ email: input.email, consentAt: new Date(), sourceReportId: report?._id })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) throw new HttpError(409, 'This email is already subscribed to price alerts.')
    throw error
  }
  return noStoreJson({ subscribed: true }, { status: 201 })
})
