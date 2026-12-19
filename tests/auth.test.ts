import { describe, expect, it, vi } from 'vitest'
import { loginSchema, registerSchema } from '../src/lib/server/auth'
import { POST as register } from '../src/app/api/auth/register/route'
import { GET as getWorkloads } from '../src/app/api/workloads/route'
import { connectionFailure } from '../src/lib/server/mongodb'
import { assertAllowedOrigin } from '../src/lib/server/http'

describe('account request validation', () => {
  it('accepts a same-origin development tunnel without authorising other sites', () => {
    const check = (site: string) => assertAllowedOrigin(new Request('http://localhost:5000/api/auth/login', {
      method: 'POST', headers: { origin: 'https://example-5000.inc1.devtunnels.ms', 'sec-fetch-site': site },
    }))
    try {
      vi.stubEnv('NODE_ENV', 'development')
      expect(() => check('same-origin')).not.toThrow()
      expect(() => check('cross-site')).toThrow()
      expect(() => check('same-site')).toThrow()
      vi.stubEnv('NODE_ENV', 'production')
      expect(() => check('same-origin')).toThrow()
    } finally {
      vi.unstubAllEnvs()
    }
  })
  it('trims names and normalizes email addresses before account creation', () => {
    expect(registerSchema.parse({
      fullName: '  Ada Lovelace  ',
      email: ' ADA@EXAMPLE.COM ',
      password: 'a-secure-password',
    })).toEqual({
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'a-secure-password',
    })

  })

  it('rejects short passwords and passwords exceeding bcrypt byte limits', () => {
    const base = { fullName: 'Test User', email: 'test@example.com' }
    expect(registerSchema.safeParse({ ...base, password: 'short' }).success).toBe(false)
    expect(registerSchema.safeParse({ ...base, password: '€'.repeat(25) }).success).toBe(false)
  })

  it('rejects extra credentials and validates login email and password', () => {
    expect(loginSchema.parse({ email: 'user@example.com', password: 'valid-password' })).toEqual({
      email: 'user@example.com',
      password: 'valid-password',
    })
    expect(loginSchema.safeParse({ email: 'bad-email', password: 'valid-password' }).success).toBe(false)
    expect(loginSchema.safeParse({ email: 'user@example.com', password: 'valid-password', role: 'admin' }).success).toBe(false)
  })

  it('rejects unconfigured cross-origin account mutations before database access', async () => {
    const response = await register(new Request('http://localhost:5000/api/auth/register', {
      method: 'POST',
      headers: { origin: 'https://attacker.example', 'content-type': 'application/json' },
      body: JSON.stringify({ fullName: 'Test User', email: 'test@example.com', password: 'valid-password' }),
    }))
    expect(response.status).toBe(403)
  })

  it('allows an explicitly configured cross-origin frontend', () => {
    const previousOrigins = process.env.CORS_ALLOWED_ORIGINS
    process.env.CORS_ALLOWED_ORIGINS = 'https://dashboard.example'

    try {
      expect(() => assertAllowedOrigin(new Request('http://localhost:5000/api/reports', {
        method: 'POST',
        headers: { origin: 'https://dashboard.example', 'sec-fetch-site': 'cross-site' },
      }))).not.toThrow()
    } finally {
      if (previousOrigins === undefined) delete process.env.CORS_ALLOWED_ORIGINS
      else process.env.CORS_ALLOWED_ORIGINS = previousOrigins
    }
  })

  it('keeps saved workloads protected for anonymous requests', async () => {
    const response = await getWorkloads(new Request('http://localhost:5000/api/workloads'))
    expect(response.status).toBe(401)
  })
})

describe('MongoDB connection errors', () => {
  it('identifies Atlas authentication failures without exposing server details', () => {
    const error = Object.assign(new Error('bad auth: authentication failed'), {
      name: 'MongoServerError',
      code: 8000,
    })

    expect(connectionFailure(error)).toBe(
      'MongoDB authentication failed. Check the database user credentials in Atlas.',
    )
  })
})
