import 'server-only'
import { randomBytes } from 'node:crypto'
import { analyse } from '@/lib/engine'
import type { Workload } from '@/lib/engine/workload'
import { HttpError } from './http'
import { connectToMongo } from './mongodb'
import { ReportModel } from './models/report'

export const PRICING_VERSION = '2026-12-19'
export const RULES_VERSION = 'v2-exclusive-levers'
const publicIdPattern = /^[A-Za-z0-9_-]{32}$/

export type PublicReportLine = {
  position: number
  modelKey: string
  monthlyRequests: number
  inputTokens: number
  outputTokens: number
  task: string
  quality: string
  recommendedKey: string
  currentUsd: number
  optimisedUsd: number
}

export type PublicReport = {
  id: string
  pricingVersion: string
  rulesVersion: string
  commitment: boolean
  currentUsd: number
  optimisedUsd: number
  monthlySavingsUsd: number
  lines: PublicReportLine[]
  createdAt: string
}

export function isPublicReportId(value: string) {
  return publicIdPattern.test(value)
}

function reportView(document: {
  publicId: string
  pricingVersion: string
  rulesVersion: string
  commitment: boolean
  currentUsd: number
  optimisedUsd: number
  monthlySavingsUsd: number
  lines: PublicReportLine[]
  createdAt: Date
}): PublicReport {
  return {
    id: document.publicId,
    pricingVersion: document.pricingVersion,
    rulesVersion: document.rulesVersion,
    commitment: document.commitment,
    currentUsd: Number(document.currentUsd),
    optimisedUsd: Number(document.optimisedUsd),
    monthlySavingsUsd: Number(document.monthlySavingsUsd),
    lines: document.lines.map((line) => ({
      position: Number(line.position),
      modelKey: line.modelKey,
      monthlyRequests: Number(line.monthlyRequests),
      inputTokens: Number(line.inputTokens),
      outputTokens: Number(line.outputTokens),
      task: line.task,
      quality: line.quality,
      recommendedKey: line.recommendedKey,
      currentUsd: Number(line.currentUsd),
      optimisedUsd: Number(line.optimisedUsd),
    })),
    createdAt: document.createdAt.toISOString(),
  }
}

export async function createPublicReport(lines: Workload[], commitment: boolean) {
  const calculation = analyse(lines, commitment)
  await connectToMongo()
  const snapshot = {
    pricingVersion: PRICING_VERSION,
    rulesVersion: RULES_VERSION,
    commitment,
    currentUsd: calculation.current,
    optimisedUsd: calculation.optimal,
    monthlySavingsUsd: calculation.saved,
    lines: calculation.rows.map((row, index) => ({
      position: index + 1,
      modelKey: row.line.model,
      monthlyRequests: row.line.requests,
      inputTokens: row.line.input,
      outputTokens: row.line.output,
      task: row.line.task,
      quality: row.line.quality,
      recommendedKey: row.selected.model.id,
      currentUsd: row.current.list,
      optimisedUsd: row.selected.cost,
    })),
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const document = await ReportModel.create({ publicId: randomBytes(24).toString('base64url'), ...snapshot })
      return reportView(document)
    } catch (error) {
      if (!(typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) || attempt === 2) throw error
    }
  }
  throw new HttpError(503, 'Could not reserve a public report ID.')
}

export async function getPublicReport(id: string): Promise<PublicReport | null> {
  if (!isPublicReportId(id)) throw new HttpError(400, 'The report link is invalid.')
  await connectToMongo()
  const document = await ReportModel.findOne({ publicId: id }).lean()
  return document ? reportView(document) : null
}

export async function getReportRecord(id: string) {
  if (!isPublicReportId(id)) throw new HttpError(400, 'The report link is invalid.')
  await connectToMongo()
  return ReportModel.findOne({ publicId: id })
}
