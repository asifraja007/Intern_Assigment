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

dotenv.config({ path: envPath })
const command = process.argv[2] ?? 'dev'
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
  console.warn('[mongodb] MONGODB_URI is empty. Add your Atlas URI to backend/.env to enable accounts and cloud data.')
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
