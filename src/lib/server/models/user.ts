import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const userSchema = new Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
}, {
  timestamps: true,
  collection: 'users',
})

userSchema.index({ email: 1 }, { unique: true })

export type UserDocument = InferSchemaType<typeof userSchema> & { _id: mongoose.Types.ObjectId }
const existingUserModel = mongoose.models.User as mongoose.Model<UserDocument> | undefined
export const User = existingUserModel ?? mongoose.model<UserDocument>('User', userSchema)
