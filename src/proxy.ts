import { NextResponse, type NextRequest } from 'next/server'
import { corsHeaders, isAllowedApiOrigin } from '@/lib/cors'

function setCorsHeaders(response: NextResponse, origin: string) {
  response.headers.set('Access-Control-Allow-Origin', origin)
  response.headers.set('Vary', 'Origin')
  for (const [key, value] of Object.entries(corsHeaders)) response.headers.set(key, value)
}

/**
 * Applies the configured CORS policy to every Route Handler and handles browser
 * preflight requests before they reach a handler.
 */
export function proxy(request: NextRequest) {
  const origin = request.headers.get('origin')
  const isAllowedOrigin = isAllowedApiOrigin(origin, request.url)

  if (request.method === 'OPTIONS') {
    if (!origin || !isAllowedOrigin) return new NextResponse(null, { status: 403 })

    const response = new NextResponse(null, { status: 204 })
    setCorsHeaders(response, origin)
    return response
  }

  const response = NextResponse.next()
  if (origin && isAllowedOrigin) setCorsHeaders(response, origin)
  return response
}

export const config = {
  matcher: '/api/:path*',
}
