import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { HttpError, assertAllowedOrigin, noStoreJson, readJson, withApiErrors } from '@/lib/server/http'
import { clientIp, hashIp, takePersistentRateLimit } from '@/lib/server/rate-limit'
import { findPasswordUser, issueSession, loginSchema, sessionCookieOptions, userView, verifyPassword } from '@/lib/server/auth'

const dummyHash = bcrypt.hash(randomUUID(), 12)

export const POST = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  if (!await takePersistentRateLimit('auth-login', await hashIp(clientIp(request)), 10, 15 * 60 * 1_000)) {
    throw new HttpError(429, 'Too many sign-in attempts. Try again later.')
  }
  const input = loginSchema.parse(await readJson(request, 8_192))
  const user = await findPasswordUser(input.email)
  const passwordHash = user?.passwordHash ?? await dummyHash
  const passwordMatches = await verifyPassword(input.password, passwordHash)
  if (!user || !passwordMatches) {
    throw new HttpError(401, 'Email or password is incorrect.')
  }
  const response = noStoreJson({ user: userView(user) })
  response.cookies.set('model_meterline_session', await issueSession(user._id.toString()), sessionCookieOptions())
  return response
})
