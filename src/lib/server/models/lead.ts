import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const leadSchema = new Schema({
  reportId: { type: Schema.Types.ObjectId, ref: 'Report', required: true, immutable: true },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254, immutable: true },
  company: { type: String, trim: true, maxlength: 120, default: undefined, immutable: true },
  jobRole: { type: String, trim: true, maxlength: 100, default: undefined, immutable: true },
  spendBand: { type: String, maxlength: 30, default: undefined, immutable: true },
  deliveryStatus: { type: String, required: true, enum: ['pending', 'sending', 'accepted', 'failed', 'not_configured'], default: 'pending' },
  providerMessageId: { type: String, maxlength: 160, default: undefined },
  deliveryError: { type: String, maxlength: 240, default: undefined },
}, {
  timestamps: true,
  collection: 'leads',
})

leadSchema.index({ reportId: 1, email: 1 }, { unique: true })

export type LeadDocument = InferSchemaType<typeof leadSchema> & { _id: mongoose.Types.ObjectId }
const existingLeadModel = mongoose.models.Lead as mongoose.Model<LeadDocument> | undefined
export const LeadModel = existingLeadModel ?? mongoose.model<LeadDocument>('Lead', leadSchema)
