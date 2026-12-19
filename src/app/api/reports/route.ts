import { z } from 'zod'
import { workloadSchema } from '@/lib/engine/workload'
import { assertSameOrigin, noStoreJson, readJson, withApiErrors } from '@/lib/server/http'
import { createPublicReport } from '@/lib/server/public-report'

const requestSchema = z.strictObject({ lines: workloadSchema, commitment: z.boolean().optional() })

/** Recalculates all money server-side before storing a privacy-safe snapshot. */
export const POST = withApiErrors(async (request) => {
  assertSameOrigin(request)
  const input = requestSchema.parse(await readJson(request, 128 * 1024))
  const report = await createPublicReport(input.lines, input.commitment ?? false)
  return noStoreJson({ id: report.id, url: `/report/${report.id}` }, { status: 201 })
})
