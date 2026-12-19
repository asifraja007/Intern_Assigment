'use client'

import { FormEvent, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Eye, EyeOff, LoaderCircle, Sparkles } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register'
  const router = useRouter()
  const auth = useAuth()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    if (isRegister && password !== confirmation) {
      setFormError('Passwords do not match.')
      return
    }
    if (new TextEncoder().encode(password).byteLength > 72) {
      setFormError('Password must be 72 bytes or fewer.')
      return
    }

    setLoading(true)
    try {
      if (isRegister) await auth.register(fullName, email, password)
      else await auth.login(email, password)
      router.replace('/')
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Authentication failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return <main className="auth-page">
    <header className="auth-topbar">
      <Link className="brand auth-brand" href="/"><span className="brand-mark"><span /></span><span>TokenTrim <em>AI</em></span></Link>
      <Link className="auth-back" href="/"><ArrowLeft size={15} /> Back to calculator</Link>
    </header>
    <section className="auth-layout">
      <div className="auth-intro">
        <span className="auth-eyebrow"><Sparkles size={14} /> MODEL METERLINE</span>
        <h1>{isRegister ? <>Your AI costs,<br /><span>all in one place.</span></> : <>Welcome back<br /><span>to your models.</span></>}</h1>
        <p>Save workloads across devices, revisit your calculation history, and keep every estimate tied to your account.</p>
        <ul><li>Private, account-scoped workloads</li><li>Secure sign-in with an HTTP-only session</li><li>Your calculator still works as a guest</li></ul>
      </div>
      <section className="auth-card" aria-labelledby="auth-heading">
        <span className="auth-card-kicker">{isRegister ? 'CREATE YOUR ACCOUNT' : 'ACCOUNT ACCESS'}</span>
        <h2 id="auth-heading">{isRegister ? 'Start with your account' : 'Sign in to continue'}</h2>
        <p className="auth-card-copy">{isRegister ? 'Your saved models sync wherever you work.' : 'Pick up where your last estimate left off.'}</p>
        <form className="auth-form" onSubmit={submit}>
          {isRegister && <label className="auth-field">Full name
            <input autoComplete="name" name="name" required minLength={2} maxLength={80} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Ada Lovelace" />
          </label>}
          <label className="auth-field">Email address
            <input autoComplete="email" name="email" type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" />
          </label>
          <label className="auth-field">Password
            <span className="auth-password-wrap">
              <input autoComplete={isRegister ? 'new-password' : 'current-password'} name="password" type={showPassword ? 'text' : 'password'} required minLength={isRegister ? 8 : 1} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'} />
              <button className="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </span>
          </label>
          {isRegister && <label className="auth-field">Confirm password
            <span className="auth-password-wrap">
              <input autoComplete="new-password" name="confirmPassword" type={showConfirmation ? 'text' : 'password'} required minLength={8} maxLength={72} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Enter your password again" aria-invalid={confirmation.length > 0 && password !== confirmation} />
              <button className="password-toggle" type="button" aria-label={showConfirmation ? 'Hide confirmation password' : 'Show confirmation password'} aria-pressed={showConfirmation} onClick={() => setShowConfirmation((shown) => !shown)}>{showConfirmation ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </span>
          </label>}
          {formError && <p className="auth-message" role="alert">{formError}</p>}
          <button className="auth-submit" type="submit" disabled={loading}>
            {loading && <LoaderCircle className="spin" size={17} />}
            {loading ? (isRegister ? 'Creating account…' : 'Signing in…') : (isRegister ? 'Create account' : 'Log in')}
          </button>
        </form>
        <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to Model Meterline?'} <Link href={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link></p>
        <Link className="auth-guest" href="/">Continue as Guest <ArrowLeft size={14} /></Link>
      </section>
    </section>
  </main>
}
