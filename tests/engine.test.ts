import { describe, expect, it } from 'vitest'
import { analyse, batchSavings, cacheEstimate, listCost, rates } from '../src/lib/engine'
import { lineSchema, type Workload } from '../src/lib/engine/workload'
import { getModel } from '../src/lib/pricing'

const line: Workload = {
  name: 'Ticket tagging', model: 'anthropic:claude-fable-5-2', requests: 1000,
  input: 2000, output: 100, task: 'Classification & extraction',
  quality: 'Must stay frontier', prefix: 80, delay: 50,
}

describe('cost engine foundation', () => {
  it('calculates input and output cost per million tokens', () => {
    expect(listCost(line, { input: 8, output: 40 })).toBeCloseTo(20)
  })

  it('aggregates independent workload costs', () => {
    const one = analyse([line])
    const two = analyse([line, { ...line, name: 'Another workload' }])
    expect(two.current).toBeCloseTo(one.current * 2)
    expect(two.saved).toBeCloseTo(one.saved * 2)
  })

  it('charges cache writes and reads for the assumed hit rate', () => {
    const cache = cacheEstimate(line, getModel(line.model))
    expect(cache).toMatchObject({ prefix: 1600, hits: 800, writes: 200 })
    // 1,600 prefix tokens × (1,000 × $8 - 800 × $0.20 - 200 × $10) / 1M.
    expect(cache?.saved).toBeCloseTo(9.344)
  })

  it('applies batch pricing only to the delay-tolerant requests', () => {
    expect(batchSavings(line, getModel(line.model))).toBeCloseTo(5)
  })

  it('reconciles savings contributions without counting discounts twice', () => {
    const report = analyse([line], true)
    const contributions = Object.values(report.contributions).reduce((a, b) => a + b, 0)
    expect(contributions).toBeCloseTo(report.current - report.optimal)
    expect(report.saved).toBeCloseTo(contributions)
    expect(report.optimal).toBeGreaterThanOrEqual(0)
  })

  it('handles zero requests without a division error', () => {
    const report = analyse([{ ...line, requests: 0 }])
    expect(report.current).toBe(0)
    expect(report.saved).toBe(0)
    expect(report.percent).toBe(0)
  })

  it('rejects negative token and request counts', () => {
    expect(lineSchema.safeParse({ ...line, input: -1 }).success).toBe(false)
    expect(lineSchema.safeParse({ ...line, requests: -1 }).success).toBe(false)
  })

  it('keeps routing as an alternative rather than adding it to selected savings', () => {
    const report = analyse([{ ...line, quality: 'Good enough is fine' }])
    const row = report.rows[0]
    expect(row.routing?.saved ?? 0).toBeGreaterThanOrEqual(0)
    const contributions = Object.values(report.contributions).reduce((sum, value) => sum + value, 0)
    expect(contributions).toBeCloseTo(report.saved)
  })

  it('uses the published long-context price once the threshold is exceeded', () => {
    const model = getModel('openai:gpt-6.3-astra')
    expect(rates(model, 272_000).input).toBe(8)
    expect(rates(model, 272_001).input).toBe(16)
    expect(rates(model, 272_001).output).toBe(60)
  })

  it('does not promise prompt-caching savings below the provider minimum prefix', () => {
    expect(cacheEstimate({ ...line, input: 900, prefix: 100 }, getModel(line.model))).toBeNull()
    expect(cacheEstimate({ ...line, prefix: 0 }, getModel(line.model))).toBeNull()
  })

  it('does not invent batch pricing for a model without a published batch rate', () => {
    const mistralLine = { ...line, model: 'mistral:mistral-small-4', input: 2_000, output: 100 }
    expect(batchSavings(mistralLine, getModel(mistralLine.model))).toBeNull()
  })

  it('rejects unknown model identifiers and decimal integer inputs', () => {
    expect(lineSchema.safeParse({ ...line, model: 'unknown:model' }).success).toBe(false)
    expect(lineSchema.safeParse({ ...line, requests: 1.5 }).success).toBe(false)
    expect(lineSchema.safeParse({ ...line, input: 1.25 }).success).toBe(false)
  })

  it('rejects workload token totals beyond the chosen model context or output limit', () => {
    expect(lineSchema.safeParse({ ...line, output: 200_000 }).success).toBe(false)
    expect(lineSchema.safeParse({ ...line, input: 999_999, output: 100_000 }).success).toBe(false)
  })

  it('never selects an eligible recommendation that costs more than the current list baseline', () => {
    const report = analyse([{ ...line, quality: 'Good enough is fine' }], true)
    expect(report.rows[0].selected.cost).toBeLessThanOrEqual(report.rows[0].current.list)
    expect(report.saved).toBeGreaterThanOrEqual(0)
  })

  it('keeps all report totals finite for zero-token workloads', () => {
    const report = analyse([{ ...line, input: 0, output: 0, requests: 10 }])
    expect(Number.isFinite(report.current)).toBe(true)
    expect(Number.isFinite(report.optimal)).toBe(true)
    expect(Number.isFinite(report.saved)).toBe(true)
  })

  it('uses only the delayed percentage when calculating batch savings', () => {
    const full = batchSavings({ ...line, delay: 100 }, getModel(line.model)) ?? 0
    const partial = batchSavings({ ...line, delay: 25 }, getModel(line.model)) ?? 0
    expect(partial).toBeCloseTo(full * 0.25)
  })

  it('keeps annual savings exactly twelve times monthly savings', () => {
    const report = analyse([line, { ...line, name: 'Second line', requests: 50 }], true)
    expect(report.annual).toBeCloseTo(report.saved * 12)
  })
})
