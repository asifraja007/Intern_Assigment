import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const aiUsageSchema = new Schema({
  attemptId: { type: String, required: true, immutable: true, maxlength: 64 },
  ipHash: { type: String, required: true, immutable: true, maxlength: 64 },
  model: { type: String, required: true, immutable: true, maxlength: 80 },
  reservedMicrousd: { type: Number, required: true, immutable: true, min: 0 },
  status: { type: String, required: true, enum: ['reserved', 'succeeded', 'failed'], default: 'reserved' },
}, {
  timestamps: true,
  collection: 'ai_usage',
})

aiUsageSchema.index({ attemptId: 1 }, { unique: true })
aiUsageSchema.index({ ipHash: 1, createdAt: -1 })

export type AIUsageDocument = InferSchemaType<typeof aiUsageSchema> & { _id: mongoose.Types.ObjectId }
const existingAIUsageModel = mongoose.models.AIUsage as mongoose.Model<AIUsageDocument> | undefined
export const AIUsageModel = existingAIUsageModel ?? mongoose.model<AIUsageDocument>('AIUsage', aiUsageSchema)
