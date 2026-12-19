import { NextResponse } from 'next/server'
import { z } from 'zod'
import { isAllowedApiOrigin } from '@/lib/cors'

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
    this.name = 'HttpError'
  }
}

type Handler = (request: Request) => Promise<Response>

export function withApiErrors(handler: Handler): Handler {
  return async (request) => {
    try {
      return await handler(request)
    } catch (error) {
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.message }, { status: error.status, headers: { 'Cache-Control': 'no-store' } })
      }
      if (error instanceof z.ZodError) {
        return NextResponse.json({ error: 'Please check the submitted information.', issues: error.issues }, { status: 400 })
      }
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
        return NextResponse.json({ error: 'That email address is already registered.' }, { status: 409 })
      }
      console.error('[api] Request failed unexpectedly.', {
        route: new URL(request.url).pathname,
        errorType: error instanceof Error ? error.name : 'UnknownError',
      })
      return NextResponse.json({ error: 'The request could not be completed. Please try again.' }, { status: 500 })
    }
  }
}

export async function readJson(request: Request, maxBytes = 64 * 1024): Promise<unknown> {
  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new HttpError(413, 'The submitted data is too large.')
  }
  const reader = request.body?.getReader()
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  if (reader) {
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > maxBytes) {
          await reader.cancel()
          throw new HttpError(413, 'The submitted data is too large.')
        }
        text += decoder.decode(value, { stream: true })
      }
      text += decoder.decode()
    } finally {
      reader.releaseLock()
    }
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new HttpError(400, 'The request body must be valid JSON.')
  }
}

/**
 * Allows same-origin browser writes and explicitly configured CORS origins.
 * The browser's preflight is handled in `src/proxy.ts`; this check keeps direct
 * requests and state-changing handlers subject to the same policy.
 */
export function assertAllowedOrigin(request: Request) {
  const origin = request.headers.get('origin')
  const site = request.headers.get('sec-fetch-site')
  if (origin) {
    // A VS Code tunnel can present a different origin to the local server.
    // Only accept browser-confirmed same-origin requests in development.
    if (process.env.NODE_ENV === 'development' && site === 'same-origin' &&
      /^(?:https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.devtunnels\.ms|https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):5000)$/i.test(origin)) {
      return
    }
    if (!isAllowedApiOrigin(origin, request.url)) {
      throw new HttpError(403, 'Cross-origin requests are not allowed.')
    }
    return
  }
  if (site === 'cross-site') {
    throw new HttpError(403, 'Cross-origin requests are not allowed.')
  }
}

export function noStoreJson(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: { 'Cache-Control': 'no-store', ...init?.headers },
  })
}
