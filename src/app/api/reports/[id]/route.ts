import { HttpError, noStoreJson, withApiErrors } from '@/lib/server/http'
import { getPublicReport } from '@/lib/server/public-report'

export const GET = withApiErrors(async (request) => {
  const id = new URL(request.url).pathname.split('/').pop() ?? ''
  const report = await getPublicReport(id)
  if (!report) throw new HttpError(404, 'This report was not found.')
  return noStoreJson({ report })
})
