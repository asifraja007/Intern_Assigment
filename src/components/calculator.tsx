'use client'

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, ChevronDown, Clipboard, DatabaseZap, LoaderCircle, LogOut, Minus, Plus, RotateCcw, Sparkles, Target, WandSparkles } from 'lucide-react'
import { analyse, tiers, type Report } from '@/lib/engine'
import { type Workload, quality } from '@/lib/engine/workload'
import { count as formatNumber, money as formatUsd } from '@/lib/format'
import { models, providers } from '@/lib/pricing'
import { tasks } from '@/lib/pricing/types'
import type { IntakeResult } from '@/lib/intake'
import { useAuth } from '@/components/auth-provider'

type EditableLine = Workload & { key: string; savedId?: string }
type SavedWorkload = { id: string; line: Workload }
type IntakeMetadata = { inferred: string[]; missing: string[] }
type Inferred = Record<string, IntakeMetadata>

const STORAGE_KEY = 'tokentrim-workloads-v1'
const sampleLine = (): EditableLine => ({
  key: crypto.randomUUID(),
  name: 'Support ticket triage',
  model: 'anthropic:claude-sonnet-5-5',
  requests: 40_000,
  input: 1_600,
  output: 180,
  task: 'Classification & extraction',
  quality: 'Good enough is fine',
  prefix: 55,
  delay: 35,
})
const blankLine = (): EditableLine => ({ ...sampleLine(), name: 'New workload', requests: 1_000, input: 500, output: 100, prefix: 0, delay: 0 })

function ModelOptions() {
  return <>{providers.map((provider) => (
    <optgroup key={provider} label={provider}>
      {models.filter((model) => model.provider === provider).map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
    </optgroup>
  ))}</>
}

function NumberField({ label, value, onChange, note, marker }: { label: string; value: number; onChange: (value: number) => void; note?: string; marker?: React.ReactNode }) {
  return <label className="field number-field"><span>{label} {marker}</span><input inputMode="numeric" type="number" min="0" value={value} onChange={(event) => onChange(Math.max(0, Number(event.target.value)))} />{note && <small>{note}</small>}</label>
}

function WorkloadEditor({ line, index, metadata, onChange, onRemove }: { line: EditableLine; index: number; metadata?: IntakeMetadata; onChange: (change: Partial<EditableLine>) => void; onRemove: () => void }) {
  const inferredField = (name: string) => metadata?.missing.includes(name) ? <em className="inferred">Missing — edit</em> : metadata?.inferred.includes(name) ? <em className="inferred">Inferred</em> : null
  const activeModel = models.find((model) => model.id === line.model)
  return <fieldset className="workload-card">
    <legend>Workload {index + 1}</legend>
    <header className="workload-toolbar">
      <div className="workload-identity"><span className="workload-number">{String(index + 1).padStart(2, '0')}</span><div><span className="workload-kicker">ACTIVE WORKLOAD</span><b>{line.name || 'Untitled workload'}</b><small>{activeModel?.provider ?? 'Model'} · live cost estimate</small></div></div>
      <button className="icon-button" type="button" aria-label={`Remove workload ${index + 1}`} onClick={onRemove}><Minus size={16} /></button>
    </header>
    <div className="input-zones">
      <section className="input-zone core-zone">
        <div className="zone-title"><span><DatabaseZap size={15} /></span><div><b>Workload setup</b><small>Model and monthly volume</small></div></div>
        <div className="field-grid core-fields">
          <label className="field wide"><span>Workload name {inferredField('name')}</span><input value={line.name} maxLength={70} onChange={(event) => onChange({ name: event.target.value })} /></label>
          <label className="field"><span>Current model {inferredField('model')}</span><select value={line.model} onChange={(event) => onChange({ model: event.target.value })}><ModelOptions /></select><ChevronDown aria-hidden="true" size={15} /></label>
          <NumberField label="Monthly requests" marker={inferredField('requests')} value={line.requests} onChange={(requests) => onChange({ requests })} />
        </div>
      </section>
      <section className="input-zone">
        <div className="zone-title"><span><Sparkles size={15} /></span><div><b>Request volume</b><small>Average tokens and reusable input</small></div></div>
        <div className="field-grid triple-fields">
          <NumberField label="Input tokens / request" marker={inferredField('input')} value={line.input} onChange={(input) => onChange({ input })} />
          <NumberField label="Output tokens / request" marker={inferredField('output')} value={line.output} onChange={(output) => onChange({ output })} />
          <NumberField label="Cacheable input prefix" marker={inferredField('prefix')} value={line.prefix} note="% of input tokens" onChange={(prefix) => onChange({ prefix: Math.min(100, prefix) })} />
        </div>
      </section>
      <section className="input-zone">
        <div className="zone-title"><span><Target size={15} /></span><div><b>Quality and timing</b><small>Task fit and batch flexibility</small></div></div>
        <div className="field-grid triple-fields">
          <label className="field"><span>Task type {inferredField('task')}</span><select value={line.task} onChange={(event) => onChange({ task: event.target.value as Workload['task'] })}>{tasks.map((task) => <option key={task}>{task}</option>)}</select><ChevronDown aria-hidden="true" size={15} /></label>
          <label className="field"><span>Quality bar {inferredField('quality')}</span><select value={line.quality} onChange={(event) => onChange({ quality: event.target.value as Workload['quality'] })}>{quality.map((value) => <option key={value}>{value}</option>)}</select><ChevronDown aria-hidden="true" size={15} /></label>
          <NumberField label="Can wait up to 24h" marker={inferredField('delay')} value={line.delay} note="% of monthly requests" onChange={(delay) => onChange({ delay: Math.min(100, delay) })} />
        </div>
      </section>
    </div>
  </fieldset>
}

function Results({ report, lines, onSave, saveState, reportId, onCopyLink, onShare, onSaveHistory, historyState, isAuthenticated }: {
  report: Report
  lines: EditableLine[]
  onSave: () => void
  saveState: { state: 'idle' | 'saving' | 'saved' | 'error'; message?: string }
  reportId: string | null
  onCopyLink: () => void
  onShare: () => void
  onSaveHistory: () => void
  historyState: { state: 'idle' | 'saving' | 'saved' | 'error'; message?: string }
  isAuthenticated: boolean
}) {
  const barMax = Math.max(...Object.values(report.contributions), 1)
  const lowSavings = report.saved < 50
  return <section id="results" className="results-section" aria-labelledby="results-heading">
    <div className="results-heading"><div><span className="eyebrow"><Sparkles size={13} /> Deterministic estimate</span><h2 id="results-heading">A cost plan you can explain.</h2><p>Prices are list estimates. Each saving is an exclusive path, so the chart always reconciles to the total.</p></div><div className="result-actions">{isAuthenticated && <button className="button button-soft" type="button" onClick={onSaveHistory} disabled={historyState.state === 'saving'}>{historyState.state === 'saving' ? <LoaderCircle className="spin" size={16} /> : <Clipboard size={16} />}{historyState.state === 'saving' ? 'Saving history…' : 'Save calculation'}</button>}<button className="button button-dark" type="button" onClick={onSave} disabled={saveState.state === 'saving'}>{saveState.state === 'saving' ? <LoaderCircle className="spin" size={16} /> : <Clipboard size={16} />}{saveState.state === 'saving' ? 'Saving…' : 'Save shareable report'}</button>{reportId && <><button className="button button-soft" type="button" onClick={onCopyLink}>Copy link</button><button className="button button-soft" type="button" onClick={onShare}>Share report</button></>}</div></div>
    {saveState.state === 'error' && <p className="form-message error" role="alert">{saveState.message}</p>}
    {saveState.state === 'saved' && <p className="form-message success"><Check size={16} /> {saveState.message}</p>}
    {historyState.message && <p className={`form-message ${historyState.state === 'error' ? 'error' : 'success'}`} role={historyState.state === 'error' ? 'alert' : 'status'}>{historyState.state === 'saved' && <Check size={16} />} {historyState.message}{historyState.state === 'error' && !isAuthenticated && <> <Link href="/login">Sign in</Link></>}</p>}
    <div className="hero-metrics">
      <article><span>Current monthly</span><strong>{formatUsd(report.current)}</strong><small>Published list prices</small></article>
      <article className="featured"><span>Optimised monthly</span><strong>{formatUsd(report.optimal)}</strong><small>{formatNumber(report.percent)}% lower estimate</small></article>
      <article><span>Potential annual savings</span><strong>{formatUsd(report.annual)}</strong><small>{formatUsd(report.saved)} / month</small></article>
    </div>
    {report.saved > 1_000 && <aside className="callout"><div><b>More than {formatUsd(report.saved)} a month is on the table.</b><span>Meterline can validate model routing and committed capacity with your real traffic.</span></div><a href="#consultation">Talk to Meterline <ArrowRight size={15} /></a></aside>}
    {lowSavings && <aside className="honest-note"><b>Your stack already looks close to efficient.</b> The estimate finds less than $50/month in defensible savings. Save it and opt into <a href="#price-alert">price-drop alerts</a> instead of forcing a model change.</aside>}
    <div className="result-layout">
      <div className="line-results">
        {report.rows.map((row, index) => <article className="line-result" key={lines[index].key}>
          <div className="line-result-header"><div><span className="result-label">{row.line.task}</span><h3>{row.line.name}</h3></div><div><span>Monthly saving</span><strong>{formatUsd(row.saved)}</strong></div></div>
          <div className="recommendation-row"><div><span>Today</span><b>{row.current.model.name}</b><small>{formatUsd(row.current.list)}</small></div><ArrowRight size={18} aria-hidden="true" /><div className="recommended"><span>Recommended</span><b>{row.selected.model.name}</b><small>{formatUsd(row.selected.cost)}</small></div></div>
          <p className="result-reason">{row.selected.model.id === row.current.model.id ? 'Keep the current model; the selected pricing lever is the largest compatible reduction.' : `Meets the ${tiers[row.selected.tier]} bar for this task at a lower estimated cost.`}</p>
          <div className="option-table" role="table" aria-label={`Top alternatives for ${row.line.name}`}><div className="option-head" role="row"><span>Model option</span><span>Tier</span><span>List cost</span><span>Trade-off</span></div>{row.options.map((option) => <div className="option-row" role="row" key={option.model.id}><b>{option.model.name}</b><span>{tiers[option.tier]}</span><span>{formatUsd(option.list)}</span><small>{option.model.note}</small></div>)}</div>
          {row.routing && <p className="routing-note">Routing pilot: send {Math.round(row.routing.fraction * 100)}% of easier requests ({formatNumber(row.routing.count)}/month) to {row.routing.model.name}; estimated alternative saving {formatUsd(row.routing.saved)}/month. This is shown separately and is not added to the total.</p>}
        </article>)}
      </div>
      <aside className="contribution-card"><div><span className="result-label">Savings contribution</span><h3>One path, reconciled</h3></div><div className="contribution-bars">{Object.entries(report.contributions).filter(([, amount]) => amount > 0).map(([name, amount]) => <div key={name}><div><span>{name}</span><b>{formatUsd(amount)}</b></div><i><em style={{ width: `${amount / barMax * 100}%` }} /></i></div>)}{report.saved === 0 && <p>No cheaper eligible configuration was found for these assumptions.</p>}</div><p>Model change, cache, batch, or commitment apply against the same list price. TokenTrim takes only the best compatible route.</p></aside>
    </div>
  </section>
}

export default function Calculator() {
  const auth = useAuth()
  const [lines, setLines] = useState<EditableLine[]>([sampleLine()])
  const [inferred, setInferred] = useState<Inferred>({})
  const [description, setDescription] = useState('')
  const [intakeState, setIntakeState] = useState<{ loading: boolean; message?: string }>({ loading: false })
  const [commitment, setCommitment] = useState(false)
  const [saveState, setSaveState] = useState<{ state: 'idle' | 'saving' | 'saved' | 'error'; message?: string }>({ state: 'idle' })
  const [historyState, setHistoryState] = useState<{ state: 'idle' | 'saving' | 'saved' | 'error'; message?: string }>({ state: 'idle' })
  const [workloadState, setWorkloadState] = useState<{ state: 'idle' | 'loading' | 'saving' | 'saved' | 'error'; message?: string }>({ state: 'idle' })
  const [savedWorkloads, setSavedWorkloads] = useState<SavedWorkload[]>([])
  const [reportId, setReportId] = useState<string | null>(null)
  const [leadState, setLeadState] = useState<{ message: string; error?: boolean } | null>(null)
  const [consultationState, setConsultationState] = useState<{ message: string; error?: boolean } | null>(null)
  const [priceAlertState, setPriceAlertState] = useState<{ message: string; error?: boolean } | null>(null)
  const [reviewPending, setReviewPending] = useState(false)
  const [storageReady, setStorageReady] = useState(false)
  const guestLines = useRef<EditableLine[]>([])
  const initialLines = useRef(lines)
  const previousUserId = useRef<string | null>(null)
  const skipNextGuestPersist = useRef(false)
  const savedReportFingerprint = useRef<string | null>(null)

  useEffect(() => {
    let frame = 0
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      frame = window.requestAnimationFrame(() => {
        try {
          if (saved) {
            const parsed = JSON.parse(saved) as EditableLine[]
            guestLines.current = parsed
            if (!auth.user) setLines(parsed)
          } else {
            guestLines.current = initialLines.current
          }
        } catch {
          guestLines.current = initialLines.current
        }
        setStorageReady(true)
      })
    } catch {
      guestLines.current = initialLines.current
      frame = window.requestAnimationFrame(() => setStorageReady(true))
    }
    return () => window.cancelAnimationFrame(frame)
  }, [auth.user])
  useEffect(() => {
    if (!storageReady || reviewPending || !['guest', 'error'].includes(auth.status)) return
    if (skipNextGuestPersist.current) {
      skipNextGuestPersist.current = false
      return
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
    guestLines.current = lines
  }, [lines, auth.status, reviewPending, storageReady])

  useEffect(() => {
    if (auth.user) {
      const userId = auth.user.id
      if (previousUserId.current === userId) return
      previousUserId.current = userId
      let active = true
      setWorkloadState({ state: 'loading' })
      fetch('/api/workloads', { credentials: 'same-origin', cache: 'no-store' })
        .then(async (response) => {
          const data = await response.json() as { workloads?: SavedWorkload[]; error?: string }
          if (!response.ok) throw new Error(data.error ?? 'Could not load your saved workloads.')
          if (!active) return
          const remote = data.workloads ?? []
          setSavedWorkloads(remote)
          if (remote.length) {
            setLines(remote.map(({ id, line }) => ({ ...line, key: id, savedId: id })))
            setWorkloadState({ state: 'saved', message: 'Your saved account workloads are loaded and ready to edit.' })
          } else {
            setWorkloadState({ state: 'idle', message: 'No account workloads yet. Save this calculator to sync it across devices.' })
          }
        })
        .catch((cause: unknown) => {
          if (active) setWorkloadState({ state: 'error', message: cause instanceof Error ? cause.message : 'Could not load your saved workloads.' })
        })
      return () => { active = false }
    }

    if (auth.status === 'guest' && previousUserId.current) {
      previousUserId.current = null
      setSavedWorkloads([])
      setWorkloadState({ state: 'idle' })
      skipNextGuestPersist.current = true
      setLines(guestLines.current)
    }
  }, [auth.user, auth.status])

  const report = useMemo(() => {
    if (reviewPending) return null
    try { return analyse(lines.map(({ key: _key, savedId: _savedId, ...line }) => line), commitment) } catch { return null }
  }, [lines, commitment, reviewPending])
  const reportFingerprint = useMemo(() => JSON.stringify({ commitment, lines: lines.map(({ key: _key, savedId: _savedId, ...line }) => line) }), [commitment, lines])
  const currentFingerprint = useRef(reportFingerprint)
  const hasUnresolvedMissingValues = lines.some((line) => (inferred[line.key]?.missing.length ?? 0) > 0)

  useEffect(() => {
    currentFingerprint.current = reportFingerprint
    if (savedReportFingerprint.current && savedReportFingerprint.current !== reportFingerprint) {
      savedReportFingerprint.current = null
      setReportId(null)
      setLeadState(null)
      setConsultationState(null)
      setPriceAlertState(null)
      setSaveState({ state: 'idle' })
    }
  }, [reportFingerprint])

  const updateLine = (key: string, change: Partial<EditableLine>) => {
    setLines((current) => current.map((line) => line.key === key ? { ...line, ...change } : line))
    const editedFields = Object.keys(change)
    setInferred((current) => {
      const metadata = current[key]
      if (!metadata) return current
      return { ...current, [key]: { inferred: metadata.inferred.filter((field) => !editedFields.includes(field)), missing: metadata.missing.filter((field) => !editedFields.includes(field)) } }
    })
  }
  const reset = () => {
    const sample = sampleLine()
    setLines([sample])
    setInferred({})
    setReviewPending(false)
    setCommitment(false)
    setSaveState({ state: 'idle' })
    setHistoryState({ state: 'idle' })
    if (!auth.user) {
      guestLines.current = [sample]
      window.localStorage.removeItem(STORAGE_KEY)
    }
  }
  const extract = async (event: FormEvent) => {
    event.preventDefault(); setIntakeState({ loading: true })
    try {
      const response = await fetch('/api/intake', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ description }) })
      const data = await response.json() as IntakeResult & { error?: string }
      if (!response.ok || data.error) throw new Error(data.error ?? 'AI intake could not complete.')
      const extracted = data.lines.map(({ inferred, missing, ...line }) => ({ line: { ...line, key: crypto.randomUUID() }, inferred, missing }))
      setLines(extracted.map(({ line }) => line))
      setInferred(Object.fromEntries(extracted.map(({ line, inferred, missing }) => [line.key, { inferred, missing }])))
      setReviewPending(true)
      setReportId(null)
      setIntakeState({ loading: false, message: 'Draft extracted. Review every highlighted field, then confirm before calculation.' })
    } catch (error) { setIntakeState({ loading: false, message: error instanceof Error ? error.message : 'AI intake could not complete. Use the manual form.' }) }
  }
  const saveReport = async () => {
    if (!report) return
    setSaveState({ state: 'saving' })
    try {
      const payload = lines.map(({ key: _key, savedId: _savedId, ...line }) => line)
      const response = await fetch('/api/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lines: payload, commitment }) })
      const data = await response.json() as { id?: string; url?: string; error?: string }
      if (!response.ok || !data.id || !data.url) throw new Error(data.error ?? 'Could not save the report.')
      if (currentFingerprint.current !== reportFingerprint) {
        setSaveState({ state: 'error', message: 'Your workload changed while the report was saving. Save the updated calculation again.' })
        return
      }
      savedReportFingerprint.current = reportFingerprint
      setReportId(data.id)
      setSaveState({ state: 'saved', message: `Saved. Your public report is ready at ${data.url}.` })
    } catch (error) { setSaveState({ state: 'error', message: error instanceof Error ? error.message : 'Could not save the report.' }) }
  }
  const saveCalculation = async () => {
    setHistoryState({ state: 'saving' })
    try {
      const payload = lines.map(({ key: _key, savedId: _savedId, ...line }) => line)
      const response = await fetch('/api/history', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines: payload, commitment }),
      })
      const data = await response.json() as { id?: string; error?: string }
      if (!response.ok || !data.id) throw new Error(data.error ?? 'Could not save this calculation.')
      setHistoryState({ state: 'saved', message: 'Calculation saved to your private history.' })
    } catch (cause) {
      setHistoryState({ state: 'error', message: cause instanceof Error ? cause.message : 'Could not save this calculation.' })
    }
  }
  const syncWorkloads = async () => {
    if (!auth.user) {
      setWorkloadState({ state: 'error', message: 'Sign in to sync workloads across devices.' })
      return
    }
    setWorkloadState({ state: 'saving' })
    try {
      let syncedLines = [...lines]
      let syncedWorkloads = [...savedWorkloads]
      for (const line of lines) {
        const { key, savedId, ...workload } = line
        const response = await fetch(savedId ? `/api/workloads/${savedId}` : '/api/workloads', {
          method: savedId ? 'PATCH' : 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ line: workload }),
        })
        const data = await response.json() as { workload?: SavedWorkload; error?: string }
        if (!response.ok || !data.workload) throw new Error(data.error ?? `Could not save “${line.name}”.`)
        const persisted = { ...line, key, savedId: data.workload.id }
        syncedLines = syncedLines.map((current) => current.key === key ? persisted : current)
        syncedWorkloads = [...syncedWorkloads.filter((entry) => entry.id !== data.workload?.id), data.workload]
        setLines(syncedLines)
        setSavedWorkloads(syncedWorkloads)
      }

      const activeIds = new Set(lines.flatMap((line) => line.savedId ? [line.savedId] : []))
      for (const stale of savedWorkloads.filter((entry) => !activeIds.has(entry.id))) {
        const response = await fetch(`/api/workloads/${stale.id}`, { method: 'DELETE', credentials: 'same-origin' })
        const data = await response.json() as { error?: string }
        if (!response.ok) throw new Error(data.error ?? `Could not delete “${stale.line.name}”.`)
        syncedWorkloads = syncedWorkloads.filter((entry) => entry.id !== stale.id)
        setSavedWorkloads(syncedWorkloads)
      }
      setWorkloadState({ state: 'saved', message: `Synced ${syncedLines.length} workload${syncedLines.length === 1 ? '' : 's'} to your account.` })
    } catch (cause) {
      setWorkloadState({ state: 'error', message: cause instanceof Error ? cause.message : 'Could not sync workloads.' })
    }
  }
  const logout = async () => {
    try {
      await auth.logout()
    } catch {
      // The provider exposes the logout error in the navigation.
    }
  }
  const submitLead = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!reportId) return
    const form = new FormData(event.currentTarget)
    const response = await fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reportId, email: form.get('email'), company: form.get('company') || undefined, jobRole: form.get('jobRole') || undefined, spendBand: form.get('spendBand') || undefined }) })
    const data = await response.json() as { error?: string; message?: string; emailStatus?: string }
    setLeadState({ message: data.message ?? data.error ?? 'We could not save your email.', error: !response.ok || data.emailStatus === 'failed' || data.emailStatus === 'not_configured' })
  }
  const submitConsultation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!reportId) return
    const form = new FormData(event.currentTarget)
    const response = await fetch('/api/consultations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reportId, email: form.get('email'), company: form.get('company') || undefined, jobRole: form.get('jobRole') || undefined, note: form.get('note') || undefined }) })
    const data = await response.json() as { error?: string; message?: string }
    setConsultationState({ message: data.message ?? data.error ?? 'We could not submit your request.', error: !response.ok })
  }
  const submitPriceAlert = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const response = await fetch('/api/price-alerts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reportId: reportId ?? undefined, email: form.get('email'), consent: form.get('consent') === 'on' }) })
    const data = await response.json() as { error?: string }
    setPriceAlertState({ message: response.ok ? 'Your alert preference was saved. Automated price monitoring and delivery are not configured yet.' : data.error ?? 'We could not save your alert preference.', error: !response.ok })
  }
  const copyReportLink = async () => {
    if (!reportId) return
    const link = `${window.location.origin}/report/${reportId}`
    try { await navigator.clipboard.writeText(link); setSaveState({ state: 'saved', message: 'Public report link copied.' }) } catch { setSaveState({ state: 'error', message: 'Could not copy the report link. You can copy it from the browser address bar.' }) }
  }
  const shareReport = async () => {
    if (!reportId) return
    const url = `${window.location.origin}/report/${reportId}`
    if (navigator.share) {
      try { await navigator.share({ title: 'TokenTrim cost report', url }); setSaveState({ state: 'saved', message: 'Share dialog opened.' }) } catch { /* The user may cancel the native share sheet. */ }
    } else {
      await copyReportLink()
    }
  }

  return <main>
    <nav className="topbar" aria-label="Main navigation"><a className="brand" href="#top"><span className="brand-mark"><span /></span><span>TokenTrim <em>AI</em></span></a><div className="nav-links"><a href="#calculator">Calculator</a><a href="#sources">Sources</a><a href="#faq">FAQ</a></div><div className="nav-session">{auth.user ? <><span className="nav-user">{auth.user.fullName}</span><Link href="/history" className="nav-history">History</Link><button type="button" className="nav-logout" onClick={logout}><LogOut size={14} /> Log out</button></> : <><Link href="/login" className="nav-history">Log in</Link><Link href="/register" className="nav-cta">Create account</Link></>}</div></nav>
    {(auth.status === 'error' || auth.error) && <p className="auth-nav-error" role="alert">{auth.error ?? 'Account status could not be verified.'} <Link href="/login">Sign in</Link></p>}
    <section className="app-hero" id="top"><div><span className="eyebrow"><Sparkles size={13} /> LLM cost intelligence</span><h1>Spend less on AI.<br /><span>Keep what works.</span></h1><p>Compare real token-price levers before you switch a model. No account needed to see the estimate.</p><a className="button button-primary" href="#calculator">Analyse my workload <ArrowRight size={17} /></a><div className="trust-row"><Check size={15} /> Deterministic math <Check size={15} /> Transparent assumptions <Check size={15} /> No email before results</div></div><div className="hero-proof"><span className="proof-label">HOW IT WORKS</span><ol><li><b>Describe your stack</b><span>Manually, or in plain English.</span></li><li><b>Check the assumptions</b><span>Edit every token and quality estimate.</span></li><li><b>Share a defensible plan</b><span>Compare exclusive savings paths.</span></li></ol><div className="proof-stat"><span>Illustrative annual opportunity</span><b>$17,200</b><em>Using prices, not promises</em></div></div></section>
    <section className="provider-strip" aria-label="Supported providers"><p>Models from</p><div>{providers.map((provider) => <span key={provider}>{provider}</span>)}</div></section>
    <section className="calculator-section" id="calculator" aria-labelledby="calculator-heading"><div className="section-header"><div><span className="eyebrow">01 — DEFINE THE WORKLOAD</span><h2 id="calculator-heading">Your cost model, made precise.</h2><p>Build each workload with the numbers you trust. Use the AI assistant for a faster first draft, then review every inferred field before the math runs.</p></div><button className="text-button" type="button" onClick={reset}><RotateCcw size={15} /> Restore sample</button></div>
      <div className="calculator-surface"><div className="surface-status"><span><i /> Live calculator</span><span>{lines.length} workload {lines.length === 1 ? 'line' : 'lines'} · saved on this device</span></div>
      <form className="intake-panel" onSubmit={extract}><div><span className="intake-icon"><WandSparkles size={18} /></span><div><b>Start with plain English</b><p>Optional AI assistant · fields remain fully editable</p></div></div><textarea value={description} maxLength={5_000} onChange={(event) => setDescription(event.target.value)} placeholder="We run 40k support conversations a month, have a long repeated system prompt, and batch ticket tagging overnight." /><button className="button button-soft" type="submit" disabled={intakeState.loading || description.trim().length < 20}>{intakeState.loading ? <LoaderCircle className="spin" size={16} /> : <WandSparkles size={16} />}{intakeState.loading ? 'Extracting…' : 'Create draft'}</button>{intakeState.message && <p className={intakeState.message.startsWith('Draft') ? 'form-message success' : 'form-message error'} role="status">{intakeState.message}</p>}</form>
      <div className="manual-divider"><span>or configure manually</span></div>
      <div className="workloads">{lines.map((line, index) => <WorkloadEditor key={line.key} line={line} index={index} metadata={inferred[line.key]} onChange={(change) => updateLine(line.key, change)} onRemove={() => setLines((current) => current.length === 1 ? current : current.filter((entry) => entry.key !== line.key))} />)}</div>
      {reviewPending && <aside className="honest-note" role="status"><b>AI draft needs your confirmation.</b> Edit any inferred or missing values above. Results remain paused until you explicitly confirm this reviewed workload.{hasUnresolvedMissingValues && <span> Complete each field marked “Missing — edit” to continue.</span>}<button type="button" className="button button-dark" disabled={hasUnresolvedMissingValues} onClick={() => { setReviewPending(false); setIntakeState({ loading: false, message: 'Draft confirmed. Your deterministic estimate is ready below.' }) }}>Confirm and calculate</button></aside>}
      <div className="calculator-actions"><button className="add-line" type="button" onClick={() => setLines((current) => [...current, blankLine()])}><Plus size={16} /> Add another workload</button><label className="commitment-toggle"><input type="checkbox" checked={commitment} onChange={(event) => setCommitment(event.target.checked)} /><span /><div><b>Model Meterline capacity</b><small>Explore a fictional, mutually exclusive 20% list-price commitment option.</small></div></label></div>
      <section className="account-workloads" aria-label="Account workload synchronization">
        <div><b>{auth.user ? `Saved workloads for ${auth.user.fullName}` : 'Sync your workloads'}</b><p>{auth.user ? 'Edits are saved to your account when you sync. Removed lines are deleted from the account at the same time.' : 'Sign in to save workloads and restore them on another device.'}</p></div>
        {auth.user ? <button className="button button-soft" type="button" onClick={syncWorkloads} disabled={workloadState.state === 'saving' || workloadState.state === 'loading'}>{workloadState.state === 'saving' || workloadState.state === 'loading' ? <LoaderCircle className="spin" size={16} /> : <Clipboard size={16} />}{workloadState.state === 'loading' ? 'Loading account…' : workloadState.state === 'saving' ? 'Syncing…' : 'Save workloads to account'}</button> : <Link className="button button-soft" href="/login">Sign in to sync <ArrowRight size={15} /></Link>}
        {workloadState.message && <p className={`form-message ${workloadState.state === 'error' ? 'error' : workloadState.state === 'saved' ? 'success' : ''}`} role={workloadState.state === 'error' ? 'alert' : 'status'}>{workloadState.message}</p>}
      </section></div>
    </section>
    {report ? <Results report={report} lines={lines} onSave={saveReport} saveState={saveState} reportId={reportId} onCopyLink={copyReportLink} onShare={shareReport} onSaveHistory={saveCalculation} historyState={historyState} isAuthenticated={Boolean(auth.user)} /> : reviewPending ? null : <p className="form-message error">Check the model and token limits in each workload line to calculate a result.</p>}
    <section className="lead-section" id="lead"><div><span className="eyebrow">SAVE OR SHARE</span><h2>Keep this decision close.</h2><p>Saving a report is optional. Public reports exclude your email, company, and workload names.</p></div>{reportId ? <><form onSubmit={submitLead} className="lead-form"><label>Email<input name="email" type="email" required placeholder="you@company.com" /></label><label>Company <small>optional</small><input name="company" maxLength={120} /></label><label>Role <small>optional</small><input name="jobRole" maxLength={100} /></label><label>Monthly spend <small>optional</small><select name="spendBand"><option value="">Select a range</option><option>Under $50</option><option>$50–$500</option><option>$500–$2k</option><option>$2k–$10k</option><option>$10k+</option></select></label><button className="button button-primary">Email my report <ArrowRight size={16} /></button>{leadState && <p className={`form-message ${leadState.error ? 'error' : 'success'}`} role={leadState.error ? 'alert' : 'status'}>{leadState.message}</p>}</form>{report && report.saved > 1_000 && <form id="consultation" onSubmit={submitConsultation} className="lead-form"><b>Request a Meterline consultation</b><label>Email<input name="email" type="email" required placeholder="you@company.com" /></label><label>Company <small>optional</small><input name="company" maxLength={120} /></label><label>Role <small>optional</small><input name="jobRole" maxLength={100} /></label><label>What would you like to validate? <small>optional</small><input name="note" maxLength={1000} /></label><button className="button button-primary">Submit request <ArrowRight size={16} /></button>{consultationState && <p className={`form-message ${consultationState.error ? 'error' : 'success'}`} role={consultationState.error ? 'alert' : 'status'}>{consultationState.message}</p>}</form>}{report && report.saved < 50 && <form id="price-alert" onSubmit={submitPriceAlert} className="lead-form"><b>Get price-drop alerts</b><label>Email<input name="email" type="email" required placeholder="you@company.com" /></label><label><input name="consent" type="checkbox" required /> I agree to receive price-drop alerts.</label><button className="button button-primary">Subscribe to alerts <ArrowRight size={16} /></button>{priceAlertState && <p className={`form-message ${priceAlertState.error ? 'error' : 'success'}`} role={priceAlertState.error ? 'alert' : 'status'}>{priceAlertState.message}</p>}</form>}</> : <div className="lead-placeholder"><Clipboard size={21} /><p>Save the calculation above to create a private email form and a shareable public report.</p></div>}</section>
    <section className="source-section" id="sources"><span className="eyebrow">PRICE DISCLOSURE</span><h2>Useful only when the assumptions are visible.</h2><p>Every model entry links to a provider source and records the date it was checked. Caching estimates exclude provider-specific storage charges where those cannot be derived from a request.</p><div>{models.map((model) => <a key={model.id} href={model.source} target="_blank" rel="noreferrer"><b>{model.name}</b><span>{model.provider} · checked {model.checked}</span><ArrowRight size={14} /></a>)}</div></section>
    <section className="faq-section" id="faq"><div><span className="eyebrow">FAQ</span><h2>Good decisions need clear limits.</h2></div><div className="faq-list"><details><summary>Is my data stored?<Plus size={17} /></summary><p>Not while you calculate. Storage begins only after you explicitly save a report; the public view strips personal details and workload names.</p></details><details><summary>How accurate is this?<Plus size={17} /></summary><p>It applies listed input and output token rates plus documented assumptions. It is an estimate, not a substitute for evals on your own production traffic.</p></details><details><summary>Can I use several workloads?<Plus size={17} /></summary><p>Yes. Add separate lines for chat, extraction, batch summaries, RAG, code, or agent workflows; each has its own token and quality assumptions.</p></details><details><summary>Why are some levers not added together?<Plus size={17} /></summary><p>Cache, batch, and commitment savings can all touch the same list-price tokens. TokenTrim selects the best compatible route so it does not promise the same dollar twice.</p></details><details><summary>What is Meterline capacity?<Plus size={17} /></summary><p>It is a clearly fictional 20% committed-capacity scenario included for this assignment, not a real offer or contractual quote.</p></details></div></section>
    <footer className="footer"><a className="brand" href="#top"><span className="brand-mark"><span /></span><span>TokenTrim <em>AI</em></span></a><p>LLM cost decisions, made legible.</p><small>Meterline is fictional. Prices must be rechecked before production use.</small></footer>
  </main>
}
