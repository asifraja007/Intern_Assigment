import { ImageResponse } from 'next/og'
import { supabaseRequest } from '@/lib/server/supabase'

export const alt = 'TokenTrim shared LLM cost report'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const runtime = 'nodejs'

export default async function OpenGraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  let current = 0
  let optimised = 0
  try {
    const response = await supabaseRequest(`/rest/v1/workload_snapshots?report_id=eq.${encodeURIComponent(id)}&select=current_usd,optimised_usd`)
    const rows = await response.json() as Array<{ current_usd: number; optimised_usd: number }>
    current = rows.reduce((sum, row) => sum + Number(row.current_usd), 0)
    optimised = rows.reduce((sum, row) => sum + Number(row.optimised_usd), 0)
  } catch { /* Render a safe generic image if storage cannot be reached. */ }
  const savings = current - optimised
  const formatted = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(savings)
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '68px', color: '#edf2fb', background: 'linear-gradient(135deg, #171d35, #423cc7)' }}>
      <div style={{ display: 'flex', alignItems: 'center', fontSize: 30, fontWeight: 700, letterSpacing: '-1px' }}><div style={{ width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 13, borderRadius: 10, background: '#fff', color: '#4741dd' }}>T</div>TokenTrim <span style={{ marginLeft: 8, color: '#b9b5ff' }}>AI</span></div>
      <div style={{ display: 'flex', flexDirection: 'column' }}><div style={{ color: '#c7cce1', fontSize: 24, letterSpacing: '3px', fontWeight: 700 }}>POTENTIAL MONTHLY SAVINGS</div><div style={{ marginTop: 10, color: '#a4efd1', fontSize: 104, fontWeight: 760, letterSpacing: '-7px' }}>{formatted}</div><div style={{ marginTop: 13, color: '#d2d7e7', fontSize: 27 }}>A privacy-safe LLM cost plan, with transparent assumptions.</div></div>
      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#c9cce0', fontSize: 22 }}><span>Models · volumes · math</span><span>tokentrim.example</span></div>
    </div>,
    size,
  )
}
