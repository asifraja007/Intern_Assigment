import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const dailyAIBudgetSchema = new Schema({
  day: { type: String, required: true, immutable: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  reservedMicrousd: { type: Number, required: true, min: 0, default: 0 },
}, {
  timestamps: true,
  collection: 'daily_ai_budgets',
})

dailyAIBudgetSchema.index({ day: 1 }, { unique: true })

export type DailyAIBudgetDocument = InferSchemaType<typeof dailyAIBudgetSchema> & { _id: mongoose.Types.ObjectId }
const existingDailyAIBudgetModel = mongoose.models.DailyAIBudget as mongoose.Model<DailyAIBudgetDocument> | undefined
export const DailyAIBudgetModel = existingDailyAIBudgetModel
  ?? mongoose.model<DailyAIBudgetDocument>('DailyAIBudget', dailyAIBudgetSchema)
