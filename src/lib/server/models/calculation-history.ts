import mongoose, { Schema, type InferSchemaType } from 'mongoose'
import { quality } from '@/lib/engine/workload'
import { tasks } from '@/lib/pricing/types'

const workloadSnapshotSchema = new Schema({
  workloadName: { type: String, required: true },
  selectedModel: { type: String, required: true },
  recommendedModel: { type: String, required: true },
  monthlyRequests: { type: Number, required: true },
  inputTokensPerRequest: { type: Number, required: true },
  outputTokensPerRequest: { type: Number, required: true },
  cacheableInputPercent: { type: Number, required: true, min: 0, max: 100 },
  taskType: { type: String, required: true, enum: tasks },
  qualityRequirement: { type: String, required: true, enum: quality },
  batchProcessingPercent: { type: Number, required: true, min: 0, max: 100 },
}, { _id: false })

const calculationHistorySchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  workloadSnapshots: { type: [workloadSnapshotSchema], required: true },
  estimatedCost: { type: Number, required: true, min: 0 },
  recommendedModel: { type: String, required: true },
  estimatedSavings: { type: Number, required: true, min: 0 },
  calculatedAt: { type: Date, required: true, default: Date.now },
}, {
  timestamps: true,
  collection: 'calculation_histories',
})

calculationHistorySchema.index({ userId: 1, calculatedAt: -1 })

export type CalculationHistoryDocument = InferSchemaType<typeof calculationHistorySchema> & { _id: mongoose.Types.ObjectId }
const existingCalculationHistoryModel = mongoose.models.CalculationHistory as mongoose.Model<CalculationHistoryDocument> | undefined
export const CalculationHistory = existingCalculationHistoryModel
  ?? mongoose.model<CalculationHistoryDocument>('CalculationHistory', calculationHistorySchema)
