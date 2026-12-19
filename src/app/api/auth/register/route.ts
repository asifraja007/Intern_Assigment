import { clientIp, hashIp, takePersistentRateLimit } from '@/lib/server/rate-limit'
import { assertAllowedOrigin, HttpError, noStoreJson, readJson, withApiErrors } from '@/lib/server/http'
import { connectToMongo } from '@/lib/server/mongodb'
import { User } from '@/lib/server/models/user'
import { hashPassword, issueSession, registerSchema, sessionCookieOptions, userView } from '@/lib/server/auth'

export const POST = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  if (!await takePersistentRateLimit('auth-register', await hashIp(clientIp(request)), 5, 60 * 60 * 1_000)) {
    throw new HttpError(429, 'Too many registration attempts. Try again later.')
  }
  const input = registerSchema.parse(await readJson(request, 8_192))
  await connectToMongo()
  if (await User.exists({ email: input.email })) {
    throw new HttpError(409, 'An account with this email already exists.')
  }
  const passwordHash = await hashPassword(input.password)
  const user = await User.create({
    fullName: input.fullName,
    email: input.email,
    passwordHash,
  })
  const response = noStoreJson({ user: userView(user) }, { status: 201 })
  response.cookies.set('model_meterline_session', await issueSession(user._id.toString()), sessionCookieOptions())
  return response
})
