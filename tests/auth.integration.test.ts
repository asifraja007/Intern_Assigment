import { randomBytes, randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import { afterAll, describe, expect, it } from 'vitest'
import { POST as register } from '../src/app/api/auth/register/route'
import { POST as login } from '../src/app/api/auth/login/route'
import { POST as logout } from '../src/app/api/auth/logout/route'
import { GET as getWorkloads, POST as createWorkload } from '../src/app/api/workloads/route'
import { PATCH as updateWorkload, DELETE as deleteWorkload } from '../src/app/api/workloads/[id]/route'
import { GET as getHistory, POST as createHistory } from '../src/app/api/history/route'
import { connectToMongo } from '../src/lib/server/mongodb'
import { User } from '../src/lib/server/models/user'
import { WorkloadModel } from '../src/lib/server/models/workload'
import { CalculationHistory } from '../src/lib/server/models/calculation-history'

dotenv.config({ path: resolve(process.cwd(), 'backend/.env') })
process.env.JWT_SECRET ||= randomBytes(64).toString('base64url')

// Never point automated tests at the application's normal database. An
// integration run requires an explicitly supplied isolated test URI.
const integrationUri = process.env.MONGODB_INTEGRATION_TEST_URI?.trim()
if (integrationUri) process.env.MONGODB_URI = integrationUri
const mongoConfigured = Boolean(integrationUri)
const origin = 'http://localhost:5000'
const testIp = `2001:db8::${randomBytes(2).toString('hex')}:${randomBytes(2).toString('hex')}`

function request(path: string, method: string, body?: unknown, cookie?: string) {
  const headers = new Headers({ origin, 'sec-fetch-site': 'same-origin', 'x-forwarded-for': testIp })
  if (body !== undefined) headers.set('content-type', 'application/json')
  if (cookie) headers.set('cookie', cookie)
  return new Request(`${origin}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

function sessionCookie(response: Response) {
  const cookie = response.headers.get('set-cookie')?.split(';', 1)[0]
  if (!cookie) throw new Error('The authentication response did not set a session cookie.')
  return cookie
}

const validLine = {
  name: 'API auth integration workload',
  model: 'anthropic:claude-sonnet-5-5',
  requests: 1_000,
  input: 1_000,
  output: 100,
  task: 'Chat',
  quality: 'Good enough is fine',
  prefix: 0,
  delay: 0,
}

describe.skipIf(!mongoConfigured)('MongoDB-backed account and workload routes', () => {
  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect()
  })

  it('registers, signs in/out, protects APIs, and isolates workload CRUD and history', async () => {
    const suffix = randomUUID()
    const firstEmail = `meterline-${suffix}@example.test`
    const secondEmail = `meterline-other-${suffix}@example.test`

    try {
      const registration = await register(request('/api/auth/register', 'POST', {
        fullName: 'Meterline Test User',
        email: firstEmail,
        password: 'a-secure-test-password',
      }))
      expect(registration.status).toBe(201)
      const registered = await registration.json() as { user: { id: string; email: string; fullName: string }; passwordHash?: string }
      expect(registered.user.email).toBe(firstEmail)
      expect(registered.passwordHash).toBeUndefined()
      expect(registration.headers.get('set-cookie')).toContain('HttpOnly')
      expect(registration.headers.get('set-cookie')).toMatch(/(?:^|;\s*)SameSite=Lax(?:;|$)/i)
      const firstCookie = sessionCookie(registration)

      const duplicate = await register(request('/api/auth/register', 'POST', {
        fullName: 'Duplicate User',
        email: firstEmail.toUpperCase(),
        password: 'a-secure-test-password',
      }))
      expect(duplicate.status).toBe(409)

      const invalidRegistration = await register(request('/api/auth/register', 'POST', {
        fullName: 'Short',
        email: 'not-an-email',
        password: 'short',
      }))
      expect(invalidRegistration.status).toBe(400)

      const badLogin = await login(request('/api/auth/login', 'POST', {
        email: firstEmail,
        password: 'incorrect-password',
      }))
      expect(badLogin.status).toBe(401)

      const signedIn = await login(request('/api/auth/login', 'POST', {
        email: firstEmail,
        password: 'a-secure-test-password',
      }))
      expect(signedIn.status).toBe(200)
      const firstLoginCookie = sessionCookie(signedIn)

      const protectedAnonymous = await getWorkloads(request('/api/workloads', 'GET'))
      expect(protectedAnonymous.status).toBe(401)

      const created = await createWorkload(request('/api/workloads', 'POST', { line: validLine }, firstLoginCookie))
      expect(created.status).toBe(201)
      const workloadResult = await created.json() as { workload: { id: string; line: typeof validLine } }
      const workloadId = workloadResult.workload.id

      const updated = await updateWorkload(request(`/api/workloads/${workloadId}`, 'PATCH', {
        line: { ...validLine, name: 'Updated integration workload', requests: 2_000 },
      }, firstLoginCookie))
      expect(updated.status).toBe(200)
      expect((await updated.json() as { workload: { line: typeof validLine } }).workload.line.name).toBe('Updated integration workload')
      const retrieved = await getWorkloads(request('/api/workloads', 'GET', undefined, firstLoginCookie))
      expect((await retrieved.json() as { workloads: Array<{ id: string }> }).workloads.map(({ id }) => id)).toContain(workloadId)

      const secondRegistration = await register(request('/api/auth/register', 'POST', {
        fullName: 'Separate Test User',
        email: secondEmail,
        password: 'another-secure-test-password',
      }))
      expect(secondRegistration.status).toBe(201)
      const secondCookie = sessionCookie(secondRegistration)

      const isolatedList = await getWorkloads(request('/api/workloads', 'GET', undefined, secondCookie))
      expect(isolatedList.status).toBe(200)
      expect((await isolatedList.json() as { workloads: unknown[] }).workloads).toHaveLength(0)
      expect((await updateWorkload(request(`/api/workloads/${workloadId}`, 'PATCH', { line: validLine }, secondCookie))).status).toBe(404)
      expect((await deleteWorkload(request(`/api/workloads/${workloadId}`, 'DELETE', undefined, secondCookie))).status).toBe(404)

      const historyCreated = await createHistory(request('/api/history', 'POST', {
        lines: [validLine],
        commitment: false,
      }, firstLoginCookie))
      expect(historyCreated.status).toBe(201)
      const history = await getHistory(request('/api/history', 'GET', undefined, firstLoginCookie))
      expect(history.status).toBe(200)
      const historyEntries = (await history.json() as { history: Array<{ workloadSnapshots: Array<{ taskType: string }> }> }).history
      expect(historyEntries).toHaveLength(1)
      expect(historyEntries[0].workloadSnapshots[0].taskType).toBe('Chat')

      const deleted = await deleteWorkload(request(`/api/workloads/${workloadId}`, 'DELETE', undefined, firstLoginCookie))
      expect(deleted.status).toBe(200)
      expect((await getWorkloads(request('/api/workloads', 'GET', undefined, firstLoginCookie)).then((response) => response.json()) as { workloads: unknown[] }).workloads).toHaveLength(0)

      const signedOut = await logout(request('/api/auth/logout', 'POST', {}, firstLoginCookie))
      expect(signedOut.status).toBe(200)
      expect(signedOut.headers.get('set-cookie')).toContain('Max-Age=0')
      expect((await getWorkloads(request('/api/workloads', 'GET'))).status).toBe(401)
    } finally {
      await connectToMongo()
      const users = await User.find({ email: { $in: [firstEmail, secondEmail] } }).select('_id').lean()
      const userIds = users.map((user) => user._id)
      await Promise.all([
        WorkloadModel.deleteMany({ userId: { $in: userIds } }),
        CalculationHistory.deleteMany({ userId: { $in: userIds } }),
      ])
      await User.deleteMany({ _id: { $in: userIds } })
    }
  }, 60_000)
})
