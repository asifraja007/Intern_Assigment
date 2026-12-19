import mongoose, { Schema, type InferSchemaType } from 'mongoose'
import { quality } from '@/lib/engine/workload'
import { tasks } from '@/lib/pricing/types'

const workloadSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  workloadName: { type: String, required: true, trim: true, maxlength: 70 },
  selectedModel: { type: String, required: true },
  monthlyRequests: { type: Number, required: true, min: 0, max: 1_000_000_000 },
  inputTokensPerRequest: { type: Number, required: true, min: 0, max: 5_000_000 },
  outputTokensPerRequest: { type: Number, required: true, min: 0, max: 5_000_000 },
  cacheableInputPercent: { type: Number, required: true, min: 0, max: 100 },
  taskType: { type: String, required: true, enum: tasks },
  qualityRequirement: { type: String, required: true, enum: quality },
  batchProcessingPercent: { type: Number, required: true, min: 0, max: 100 },
}, {
  timestamps: true,
  collection: 'workloads',
})

workloadSchema.index({ userId: 1, updatedAt: -1 })

export type WorkloadDocument = InferSchemaType<typeof workloadSchema> & { _id: mongoose.Types.ObjectId }
const existingWorkloadModel = mongoose.models.Workload as mongoose.Model<WorkloadDocument> | undefined
export const WorkloadModel = existingWorkloadModel ?? mongoose.model<WorkloadDocument>('Workload', workloadSchema)
