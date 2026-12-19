import { assertAllowedOrigin, noStoreJson, withApiErrors } from '@/lib/server/http'
import { sessionCookieOptions } from '@/lib/server/auth'

export const POST = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  const response = noStoreJson({ ok: true })
  response.cookies.set('model_meterline_session', '', { ...sessionCookieOptions(), maxAge: 0 })
  return response
})
