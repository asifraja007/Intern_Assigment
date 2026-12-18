import { NextResponse } from 'next/server'
import { z } from 'zod'
import { analyse } from '@/lib/engine'
import { workloadSchema } from '@/lib/engine/workload'
import { supabaseRequest } from '@/lib/server/supabase'

const requestSchema = z.strictObject({ lines: workloadSchema, commitment: z.boolean().optional() })
const taskMap = {
  Chat: 'chat',
  'Classification & extraction': 'classification',
  Summarisation: 'summarisation',
  'Code generation': 'code',
  'RAG & Q&A': 'rag',
  'Agentic & multi-step': 'agentic',
} as const
const qualityMap = {
  'Must stay frontier': 'frontier',
  'Good enough is fine': 'balanced',
  'Cheapest that works': 'economy',
} as const

export async function POST(request: Request) {
  try {
    const input = requestSchema.parse(await request.json())
    const report = analyse(input.lines, input.commitment ?? false)
    const lines = report.rows.map((row) => ({
      model_key: row.line.model,
      monthly_requests: row.line.requests,
      input_tokens: row.line.input,
      output_tokens: row.line.output,
      task: taskMap[row.line.task],
      quality: qualityMap[row.line.quality],
      prefix_pct: row.line.prefix,
      batch_pct: row.line.delay,
      recommended_key: row.selected.model.id,
      // Routing is presented as a separate pilot path in the UI, not selected
      // into this mutually exclusive saved total.
      route_key: null,
      route_pct: 0,
      current_usd: row.current.list,
      replacement_usd: Math.max(0, row.contributions['Model change']),
      cache_usd: row.contributions['Prompt caching'],
      batch_usd: row.contributions.Batch,
      routing_usd: 0,
      commitment_usd: row.contributions.Commitment,
    }))
    const response = await supabaseRequest('/rest/v1/rpc/save_report', {
      method: 'POST',
      body: JSON.stringify({ p_pricing_version: '2026-12-19', p_rules_version: 'v1', p_lines: lines }),
    })
    const id = await response.json() as string
    return NextResponse.json({ id, url: `/report/${id}` })
  } catch (error) {
    const message = error instanceof z.ZodError ? 'The report inputs are invalid.'
      : error instanceof Error ? error.message : 'Could not save this report.'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
