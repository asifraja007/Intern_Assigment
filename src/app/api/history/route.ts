import { z } from 'zod'
import { analyse } from '@/lib/engine'
import { workloadSchema } from '@/lib/engine/workload'
import { assertAllowedOrigin, noStoreJson, readJson, withApiErrors } from '@/lib/server/http'
import { requireUser } from '@/lib/server/auth'
import { connectToMongo } from '@/lib/server/mongodb'
import { CalculationHistory } from '@/lib/server/models/calculation-history'

const historyInputSchema = z.strictObject({
  lines: workloadSchema,
  commitment: z.boolean().optional(),
})

export const GET = withApiErrors(async (request) => {
  const user = await requireUser(request)
  await connectToMongo()
  const entries = await CalculationHistory.find({ userId: user.id })
    .sort({ calculatedAt: -1 })
    .limit(100)
    .lean()
  return noStoreJson({ history: entries.map((entry) => ({
    id: entry._id.toString(),
    workloadSnapshots: entry.workloadSnapshots,
    estimatedCost: entry.estimatedCost,
    recommendedModel: entry.recommendedModel,
    estimatedSavings: entry.estimatedSavings,
    calculatedAt: entry.calculatedAt.toISOString(),
  })) })
})

export const POST = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  const user = await requireUser(request)
  const input = historyInputSchema.parse(await readJson(request, 128 * 1024))
  const report = analyse(input.lines, input.commitment ?? false)
  await connectToMongo()
  const workloadSnapshots = report.rows.map((row) => ({
    workloadName: row.line.name,
    selectedModel: row.line.model,
    recommendedModel: row.selected.model.id,
    monthlyRequests: row.line.requests,
    inputTokensPerRequest: row.line.input,
    outputTokensPerRequest: row.line.output,
    cacheableInputPercent: row.line.prefix,
    taskType: row.line.task,
    qualityRequirement: row.line.quality,
    batchProcessingPercent: row.line.delay,
  }))
  const recommendedModel = [...new Set(report.rows.map((row) => row.selected.model.name))].join(', ')
  const entry = await CalculationHistory.create({
    userId: user.id,
    workloadSnapshots,
    estimatedCost: report.optimal,
    recommendedModel,
    estimatedSavings: report.saved,
    calculatedAt: new Date(),
  })
  return noStoreJson({ id: entry._id.toString() }, { status: 201 })
})
