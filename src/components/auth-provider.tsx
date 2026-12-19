'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

export type AuthUser = { id: string; fullName: string; email: string }
type AuthStatus = 'loading' | 'authenticated' | 'guest' | 'error'

type AuthContextValue = {
  user: AuthUser | null
  status: AuthStatus
  error: string | null
  clearError: () => void
  login: (email: string, password: string) => Promise<void>
  register: (fullName: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function responseError<T extends { error?: string }>(response: Response, fallback: string) {
  const data = await response.json() as T
  if (!response.ok) throw new Error(data.error ?? fallback)
  return data
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setStatus('loading')
    try {
      const response = await fetch('/api/auth/me', { cache: 'no-store', credentials: 'same-origin' })
      const data = await responseError<{ error?: string; user: AuthUser | null }>(response, 'Could not verify your account.')
      setUser(data.user as AuthUser | null)
      setStatus(data.user ? 'authenticated' : 'guest')
      setError(null)
    } catch (cause) {
      setUser(null)
      setStatus('error')
      setError(cause instanceof Error ? cause.message : 'Could not verify your account.')
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh() }, 0)
    return () => window.clearTimeout(timer)
  }, [refresh])

  const authenticate = useCallback(async (url: string, body: Record<string, string>) => {
    setError(null)
    try {
      const response = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await responseError<{ error?: string; user: AuthUser }>(response, 'Could not sign in.')
      setUser(data.user as AuthUser)
      setStatus('authenticated')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not sign in. Please try again.'
      setError(message)
      throw new Error(message)
    }
  }, [])

  const login = useCallback((email: string, password: string) => (
    authenticate('/api/auth/login', { email, password })
  ), [authenticate])

  const register = useCallback((fullName: string, email: string, password: string) => (
    authenticate('/api/auth/register', { fullName, email, password })
  ), [authenticate])

  const logout = useCallback(async () => {
    setError(null)
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      await responseError<{ error?: string; ok: boolean }>(response, 'Could not sign out.')
      setUser(null)
      setStatus('guest')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not sign out. Please try again.'
      setError(message)
      throw new Error(message)
    }
  }, [])

  const value = useMemo(() => ({
    user,
    status,
    error,
    clearError: () => setError(null),
    login,
    register,
    logout,
  }), [user, status, error, login, register, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider.')
  return context
}
