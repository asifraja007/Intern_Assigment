type SupabaseConfig = { url: string; key: string }

export function supabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '')
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  return url && key ? { url, key } : null
}

export async function supabaseRequest(path: string, init: RequestInit = {}) {
  const config = supabaseConfig()
  if (!config) throw new Error('Report storage is not configured.')
  const response = await fetch(`${config.url}${path}`, {
    ...init,
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
    cache: 'no-store',
  })
  if (!response.ok) throw new Error(`Storage request failed (${response.status}).`)
  return response
}
