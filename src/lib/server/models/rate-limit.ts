import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const rateLimitSchema = new Schema({
  scope: { type: String, required: true, immutable: true, maxlength: 50 },
  key: { type: String, required: true, immutable: true, maxlength: 128 },
  windowStart: { type: Date, required: true },
  hits: { type: Number, required: true, min: 0, default: 0 },
}, {
  timestamps: true,
  collection: 'rate_limits',
})

rateLimitSchema.index({ scope: 1, key: 1 }, { unique: true })
rateLimitSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 2 * 24 * 60 * 60 })

export type RateLimitDocument = InferSchemaType<typeof rateLimitSchema> & { _id: mongoose.Types.ObjectId }
const existingRateLimitModel = mongoose.models.RateLimit as mongoose.Model<RateLimitDocument> | undefined
export const RateLimitModel = existingRateLimitModel ?? mongoose.model<RateLimitDocument>('RateLimit', rateLimitSchema)
