import { z } from 'zod'
import { assertAllowedOrigin, HttpError, noStoreJson, readJson, withApiErrors } from '@/lib/server/http'
import { getReportRecord, isPublicReportId } from '@/lib/server/public-report'
import { ConsultationRequestModel } from '@/lib/server/models/consultation-request'
import { clientIp, hashIp, takePersistentRateLimit } from '@/lib/server/rate-limit'

const requestSchema = z.strictObject({
  reportId: z.string().refine(isPublicReportId),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  company: z.string().trim().min(1).max(120).optional(),
  jobRole: z.string().trim().min(1).max(100).optional(),
  note: z.string().trim().min(1).max(1_000).optional(),
})

export const POST = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  if (!await takePersistentRateLimit('consultation', await hashIp(clientIp(request)), 3, 60 * 60 * 1_000)) {
    throw new HttpError(429, 'Too many requests. Try again later.')
  }
  const input = requestSchema.parse(await readJson(request, 16 * 1024))
  const report = await getReportRecord(input.reportId)
  if (!report) throw new HttpError(404, 'The saved report was not found.')
  try {
    await ConsultationRequestModel.create({ reportId: report._id, email: input.email, company: input.company, jobRole: input.jobRole, note: input.note })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) throw new HttpError(409, 'A consultation request already exists for this report and email.')
    throw error
  }
  return noStoreJson({ submitted: true, message: 'Consultation request submitted. This is not a confirmed booking.' }, { status: 201 })
})
