import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const reportLineSchema = new Schema({
  position: { type: Number, required: true, min: 1, max: 20 },
  modelKey: { type: String, required: true, maxlength: 120 },
  monthlyRequests: { type: Number, required: true, min: 0, max: 1_000_000_000 },
  inputTokens: { type: Number, required: true, min: 0, max: 5_000_000 },
  outputTokens: { type: Number, required: true, min: 0, max: 5_000_000 },
  task: { type: String, required: true, maxlength: 80 },
  quality: { type: String, required: true, maxlength: 80 },
  recommendedKey: { type: String, required: true, maxlength: 120 },
  currentUsd: { type: Number, required: true, min: 0 },
  optimisedUsd: { type: Number, required: true, min: 0 },
}, { _id: false })

const reportSchema = new Schema({
  publicId: { type: String, required: true, immutable: true, maxlength: 64 },
  pricingVersion: { type: String, required: true, immutable: true, maxlength: 40 },
  rulesVersion: { type: String, required: true, immutable: true, maxlength: 40 },
  commitment: { type: Boolean, required: true, immutable: true },
  currentUsd: { type: Number, required: true, min: 0, immutable: true },
  optimisedUsd: { type: Number, required: true, min: 0, immutable: true },
  monthlySavingsUsd: { type: Number, required: true, min: 0, immutable: true },
  lines: { type: [reportLineSchema], required: true, immutable: true },
}, {
  timestamps: true,
  collection: 'reports',
})

reportSchema.index({ publicId: 1 }, { unique: true })

export type ReportDocument = InferSchemaType<typeof reportSchema> & { _id: mongoose.Types.ObjectId }
const existingReportModel = mongoose.models.Report as mongoose.Model<ReportDocument> | undefined
export const ReportModel = existingReportModel ?? mongoose.model<ReportDocument>('Report', reportSchema)
