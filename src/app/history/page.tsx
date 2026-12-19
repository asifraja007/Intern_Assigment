'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Clock3, LoaderCircle, Sparkles } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'

type HistoryEntry = {
  id: string
  workloadSnapshots: Array<{ workloadName: string; selectedModel: string; recommendedModel: string; taskType: string; monthlyRequests: number }>
  estimatedCost: number
  recommendedModel: string
  estimatedSavings: number
  calculatedAt: string
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 })
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function HistoryPage() {
  const { user, status } = useAuth()
  const [entries, setEntries] = useState<HistoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    fetch('/api/history', { credentials: 'same-origin', cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json() as { history?: HistoryEntry[]; error?: string }
        if (!response.ok) throw new Error(data.error ?? 'Could not load calculation history.')
        if (active) setEntries(data.history ?? [])
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load calculation history.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user])

  return <main className="member-page">
    <header className="member-topbar">
      <Link className="brand auth-brand" href="/"><span className="brand-mark"><span /></span><span>TokenTrim <em>AI</em></span></Link>
      <Link className="auth-back" href="/"><ArrowLeft size={15} /> Calculator</Link>
    </header>
    <section className="history-content">
      <span className="auth-eyebrow"><Clock3 size={14} /> YOUR ACCOUNT</span>
      <h1>Calculation history<span>.</span></h1>
      <p className="history-lede">{user ? `Saved privately for ${user.fullName}.` : 'Review estimates saved to your account.'}</p>
      {status === 'loading' && <p className="history-state"><LoaderCircle className="spin" size={18} /> Checking your account…</p>}
      {status === 'error' && <p className="auth-message" role="alert">Your account could not be verified. Refresh the page to try again.</p>}
      {status === 'guest' && <div className="history-empty"><p>Sign in to view your saved calculations. Your calculator remains available without an account.</p><Link className="auth-submit history-action" href="/login">Log in <ArrowRight size={16} /></Link></div>}
      {user && loading && <p className="history-state"><LoaderCircle className="spin" size={18} /> Loading saved calculations…</p>}
      {user && error && <p className="auth-message" role="alert">{error}</p>}
      {user && !loading && !error && entries.length === 0 && <div className="history-empty"><Sparkles size={21} /><p>No saved calculations yet. Run an estimate and save it to build your history.</p><Link href="/#calculator">Open the calculator <ArrowRight size={14} /></Link></div>}
      {user && entries.length > 0 && <div className="history-list">{entries.map((entry) => <article className="history-entry" key={entry.id}>
        <div className="history-entry-title"><span>{dateTime.format(new Date(entry.calculatedAt))}</span><b>{entry.workloadSnapshots.length} workload{entry.workloadSnapshots.length === 1 ? '' : 's'}</b></div>
        <div className="history-entry-metrics"><div><span>Optimised estimate / month</span><strong>{currency.format(entry.estimatedCost)}</strong></div><div><span>Estimated savings / month</span><strong>{currency.format(entry.estimatedSavings)}</strong></div></div>
        <p>Recommended: {entry.recommendedModel}</p>
        <ul>{entry.workloadSnapshots.map((workload, index) => <li key={`${entry.id}-${index}`}>{workload.workloadName} · {workload.taskType} · {workload.monthlyRequests.toLocaleString()} requests/month: {workload.selectedModel} → {workload.recommendedModel}</li>)}</ul>
      </article>)}</div>}
    </section>
  </main>
}
