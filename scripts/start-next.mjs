import { randomBytes } from 'node:crypto'
import { appendFileSync, chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import dotenv from 'dotenv'

const root = process.cwd()
const envPath = resolve(root, 'backend/.env')
const envExamplePath = resolve(root, 'backend/.env.example')

if (!existsSync(envPath)) {
  writeFileSync(envPath, readFileSync(envExamplePath, 'utf8'), { mode: 0o600 })
}
chmodSync(envPath, 0o600)

const command = process.argv[2] ?? 'dev'

// Project-level env files (synced from Vercel) must load before the local
// backend/.env template; dotenv never overrides, and an empty template value
// would otherwise shadow the real value for the Next.js child process.
const projectEnvFiles = command === 'dev'
  ? ['.env.development.local', '.env.local', '.env.development']
  : ['.env.production.local', '.env.local', '.env.production']
for (const file of projectEnvFiles) {
  const path = resolve(root, file)
  if (existsSync(path)) dotenv.config({ path, quiet: true })
}
dotenv.config({ path: envPath, quiet: true })
for (const [key, value] of Object.entries(process.env)) {
  if (value === '') delete process.env[key]
}

if (!process.env.MONGODB_URI?.trim() && process.env.STORAGE_MONGODB_URI?.trim()) {
  process.env.MONGODB_URI = process.env.STORAGE_MONGODB_URI.trim()
}
if (!process.env.JWT_SECRET?.trim() && process.env.JWT_SECRET_KEY?.trim()) {
  process.env.JWT_SECRET = process.env.JWT_SECRET_KEY.trim()
}
const nextArgs = command === 'dev' ? ['dev'] : command === 'start' ? ['start'] : null
if (!nextArgs) {
  console.error('[startup] Supported commands are: dev, start.')
  process.exit(1)
}

if (!process.env.JWT_SECRET?.trim()) {
  if (command === 'start' || process.env.NODE_ENV === 'production') {
    console.error('[auth] Set JWT_SECRET in the production environment before starting the app.')
    process.exit(1)
  }
  const secret = randomBytes(64).toString('base64url')
  const current = readFileSync(envPath, 'utf8')
  if (/^JWT_SECRET=.*$/m.test(current)) {
    writeFileSync(envPath, current.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`), { mode: 0o600 })
  } else {
    appendFileSync(envPath, `${current.endsWith('\n') ? '' : '\n'}JWT_SECRET=${secret}\n`, { mode: 0o600 })
  }
  process.env.JWT_SECRET = secret
  console.info('[auth] Generated and saved a secure local JWT secret in backend/.env.')
}

const port = Number(process.env.PORT || 5000)
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  console.error('[startup] PORT must be an integer between 1 and 65535.')
  process.exit(1)
}

if (!process.env.MONGODB_URI?.trim()) {
  console.warn('[mongodb] MONGODB_URI is empty. Set it in the project environment (or backend/.env) to enable accounts and cloud data.')
} else {
  console.info('[mongodb] Connection URI found; connecting on first database request.')
}

const require = createRequire(import.meta.url)
const nextCli = require.resolve('next/dist/bin/next')
nextArgs.push('--port', String(port))
const child = spawn(process.execPath, [nextCli, ...nextArgs], {
  cwd: root,
  env: {
    ...process.env,
    NODE_ENV: command === 'start' ? 'production' : 'development',
    PORT: String(port),
  },
  stdio: 'inherit',
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal))
}
child.on('error', (error) => {
  console.error(`[startup] Could not start Next.js (${error.name}).`)
  process.exitCode = 1
})
child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0)
})
