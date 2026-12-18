import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Check, ExternalLink } from 'lucide-react'
import { getModel } from '@/lib/pricing'
import { money } from '@/lib/format'
import { supabaseRequest } from '@/lib/server/supabase'

type Snapshot = {
  line_no: number
  model_key: string
  monthly_requests: number
  input_tokens: number
  output_tokens: number
  task: string
  quality: string
  recommended_key: string
  current_usd: number
  optimised_usd: number
}

function modelName(key: string) {
  try { return getModel(key).name } catch { return key }
}

async function loadReport(id: string): Promise<Snapshot[]> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return []
  try {
    const response = await supabaseRequest(`/rest/v1/workload_snapshots?report_id=eq.${encodeURIComponent(id)}&select=line_no,model_key,monthly_requests,input_tokens,output_tokens,task,quality,recommended_key,current_usd,optimised_usd&order=line_no.asc`)
    return response.json() as Promise<Snapshot[]>
  } catch { return [] }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const rows = await loadReport(id)
  const savings = rows.reduce((total, row) => total + (Number(row.current_usd) - Number(row.optimised_usd)), 0)
  const image = `/report/${id}/opengraph-image`
  return {
    title: rows.length ? `TokenTrim report: ${money(savings)} monthly opportunity` : 'TokenTrim shared report',
    description: rows.length ? `A privacy-safe LLM cost estimate across ${rows.length} workload line${rows.length === 1 ? '' : 's'}.` : 'A shared TokenTrim report.',
    openGraph: { images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', images: [image] },
  }
}

export default async function SharedReport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const rows = await loadReport(id)
  if (!rows.length) notFound()
  const current = rows.reduce((total, row) => total + Number(row.current_usd), 0)
  const optimised = rows.reduce((total, row) => total + Number(row.optimised_usd), 0)
  const savings = current - optimised
  return <main className="shared-page">
    <nav className="topbar"><Link className="brand" href="/"><span className="brand-mark"><span /></span><span>TokenTrim <em>AI</em></span></Link><Link className="shared-back" href="/"><ArrowLeft size={15} /> Run your own estimate</Link></nav>
    <section className="shared-hero"><span className="eyebrow">SHARED, PRIVACY-SAFE REPORT</span><h1>{money(savings)} monthly<br /><span>opportunity.</span></h1><p>This snapshot contains models, traffic volumes, and calculated results only. It does not expose the report owner’s email, company, or workload names.</p></section>
    <section className="shared-metrics"><article><span>Current monthly</span><strong>{money(current)}</strong></article><article><span>Optimised monthly</span><strong>{money(optimised)}</strong></article><article><span>Annual opportunity</span><strong>{money(savings * 12)}</strong></article></section>
    <section className="shared-lines" aria-label="Shared workload breakdown">{rows.map((row) => {
      return <article key={row.line_no}><div><span>Workload {row.line_no} · {row.task}</span><h2>{modelName(row.model_key)} <small>to</small> {modelName(row.recommended_key)}</h2><p>{Number(row.monthly_requests).toLocaleString()} requests/month · {Number(row.input_tokens).toLocaleString()} input + {Number(row.output_tokens).toLocaleString()} output tokens/request</p></div><div><span>Monthly saving</span><strong>{money(Number(row.current_usd) - Number(row.optimised_usd))}</strong></div></article>
    })}</section>
    <section className="shared-disclaimer"><Check size={18} /><p>These are estimates using saved pricing and decision rules. Validate model quality with your own evaluations before changing production traffic.</p><Link href="/">Calculate your own <ExternalLink size={14} /></Link></section>
  </main>
}
