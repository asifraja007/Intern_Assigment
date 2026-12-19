import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Check, ExternalLink } from 'lucide-react'
import { getModel } from '@/lib/pricing'
import { money } from '@/lib/format'
import { getPublicReport, isPublicReportId } from '@/lib/server/public-report'

function modelName(key: string) {
  try { return getModel(key).name } catch { return key }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const report = await getPublicReport(id).catch(() => null)
  const savings = report?.monthlySavingsUsd ?? 0
  const image = `/report/${id}/opengraph-image`
  return {
    title: report ? `TokenTrim report: ${money(savings)} monthly opportunity` : 'TokenTrim shared report',
    description: report ? `A privacy-safe LLM cost estimate across ${report.lines.length} workload line${report.lines.length === 1 ? '' : 's'}.` : 'A shared TokenTrim report.',
    openGraph: { images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', images: [image] },
  }
}

export default async function SharedReport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isPublicReportId(id)) notFound()
  const report = await getPublicReport(id)
  if (!report) notFound()
  return <main className="shared-page">
    <nav className="topbar"><Link className="brand" href="/"><span className="brand-mark"><span /></span><span>TokenTrim <em>AI</em></span></Link><Link className="shared-back" href="/"><ArrowLeft size={15} /> Run your own estimate</Link></nav>
    <section className="shared-hero"><span className="eyebrow">SHARED, PRIVACY-SAFE REPORT</span><h1>{money(report.monthlySavingsUsd)} monthly<br /><span>opportunity.</span></h1><p>This snapshot contains models, traffic volumes, and calculated results only. It does not expose the report owner’s email, company, or workload names.</p></section>
    <section className="shared-metrics"><article><span>Current monthly</span><strong>{money(report.currentUsd)}</strong></article><article><span>Optimised monthly</span><strong>{money(report.optimisedUsd)}</strong></article><article><span>Annual opportunity</span><strong>{money(report.monthlySavingsUsd * 12)}</strong></article></section>
    <section className="shared-lines" aria-label="Shared workload breakdown">{report.lines.map((line) => <article key={line.position}><div><span>Workload {line.position} · {line.task}</span><h2>{modelName(line.modelKey)} <small>to</small> {modelName(line.recommendedKey)}</h2><p>{Number(line.monthlyRequests).toLocaleString()} requests/month · {Number(line.inputTokens).toLocaleString()} input + {Number(line.outputTokens).toLocaleString()} output tokens/request</p></div><div><span>Monthly saving</span><strong>{money(line.currentUsd - line.optimisedUsd)}</strong></div></article>)}</section>
    <section className="shared-disclaimer"><Check size={18} /><p>These are estimates using saved pricing ({report.pricingVersion}) and decision rules. Validate model quality with your own evaluations before changing production traffic.</p><Link href="/">Calculate your own <ExternalLink size={14} /></Link></section>
  </main>
}
