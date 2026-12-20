import 'server-only'
import bcrypt from 'bcryptjs'
import jwt, { type JwtPayload } from 'jsonwebtoken'
import { Types } from 'mongoose'
import { z } from 'zod'
import { User } from './models/user'
import { connectToMongo } from './mongodb'
import { HttpError } from './http'

export const SESSION_COOKIE = 'model_meterline_session'
const SESSION_DURATION_SECONDS = 7 * 24 * 60 * 60
const SESSION_ISSUER = 'model-meterline'

export const registerSchema = z.strictObject({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(8).max(72).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 bytes.'),
})

export const loginSchema = z.strictObject({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(72).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password is too long.'),
})

export type SafeUser = { id: string; fullName: string; email: string }

export function userView(user: { _id: Types.ObjectId; fullName: string; email: string }): SafeUser {
  return { id: user._id.toString(), fullName: user.fullName, email: user.email }
}

function jwtSecret() {
  const secret = process.env.JWT_SECRET?.trim() || process.env.JWT_SECRET_KEY?.trim()
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new HttpError(503, 'Authentication is not configured. Start the app with npm run dev to create a local secret.')
  }
  return secret
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12)
}

export async function issueSession(userId: string) {
  return jwt.sign({ sub: userId }, jwtSecret(), {
    algorithm: 'HS256',
    expiresIn: SESSION_DURATION_SECONDS,
    issuer: SESSION_ISSUER,
    audience: SESSION_ISSUER,
  })
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_DURATION_SECONDS,
  }
}

function cookieValue(request: Request) {
  const prefix = `${SESSION_COOKIE}=`
  return request.headers.get('cookie')?.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix))?.slice(prefix.length)
}

function tokenSubject(token: string): string {
  try {
    const payload = jwt.verify(token, jwtSecret(), {
      algorithms: ['HS256'],
      issuer: SESSION_ISSUER,
      audience: SESSION_ISSUER,
    }) as JwtPayload
    if (typeof payload.sub !== 'string' || !Types.ObjectId.isValid(payload.sub)) throw new Error('Invalid subject')
    return payload.sub
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again.')
  }
}

export async function optionalUser(request: Request) {
  const token = cookieValue(request)
  if (!token) return null
  const userId = tokenSubject(token)
  await connectToMongo()
  const user = await User.findById(userId).select('_id fullName email').lean()
  if (!user) throw new HttpError(401, 'Your session has expired. Please sign in again.')
  return userView(user)
}

export async function requireUser(request: Request) {
  const user = await optionalUser(request)
  if (!user) throw new HttpError(401, 'Please sign in to continue.')
  return user
}

export async function findPasswordUser(email: string) {
  await connectToMongo()
  return User.findOne({ email }).select('+passwordHash')
}

export async function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash)
}
