import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const consultationRequestSchema = new Schema({
  reportId: { type: Schema.Types.ObjectId, ref: 'Report', required: true, immutable: true },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254, immutable: true },
  company: { type: String, trim: true, maxlength: 120, default: undefined, immutable: true },
  jobRole: { type: String, trim: true, maxlength: 100, default: undefined, immutable: true },
  note: { type: String, trim: true, maxlength: 1_000, default: undefined, immutable: true },
  status: { type: String, enum: ['submitted'], default: 'submitted', required: true },
}, {
  timestamps: true,
  collection: 'consultation_requests',
})

consultationRequestSchema.index({ reportId: 1, email: 1 }, { unique: true })

export type ConsultationRequestDocument = InferSchemaType<typeof consultationRequestSchema> & { _id: mongoose.Types.ObjectId }
const existingConsultationModel = mongoose.models.ConsultationRequest as mongoose.Model<ConsultationRequestDocument> | undefined
export const ConsultationRequestModel = existingConsultationModel
  ?? mongoose.model<ConsultationRequestDocument>('ConsultationRequest', consultationRequestSchema)
