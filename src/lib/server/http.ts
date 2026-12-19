import { NextResponse } from 'next/server'
import { z } from 'zod'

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

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get('origin')
  const site = request.headers.get('sec-fetch-site')
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        throw new HttpError(403, 'Cross-origin requests are not allowed.')
      }
    } catch (error) {
      if (error instanceof HttpError) throw error
      throw new HttpError(403, 'Cross-origin requests are not allowed.')
    }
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
