import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const priceAlertSchema = new Schema({
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254, immutable: true },
  consentAt: { type: Date, required: true, immutable: true },
  sourceReportId: { type: Schema.Types.ObjectId, ref: 'Report', default: undefined, immutable: true },
}, {
  timestamps: true,
  collection: 'price_alerts',
})

priceAlertSchema.index({ email: 1 }, { unique: true })

export type PriceAlertDocument = InferSchemaType<typeof priceAlertSchema> & { _id: mongoose.Types.ObjectId }
const existingPriceAlertModel = mongoose.models.PriceAlert as mongoose.Model<PriceAlertDocument> | undefined
export const PriceAlertModel = existingPriceAlertModel ?? mongoose.model<PriceAlertDocument>('PriceAlert', priceAlertSchema)
