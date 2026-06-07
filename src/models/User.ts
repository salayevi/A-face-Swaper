import mongoose, { Schema, Document } from 'mongoose'

export interface IUser extends Document {
  telegramId: number
  username?: string
  firstName: string
  lastName?: string
  photoUrl?: string
  languageCode?: string
  isPremium: boolean
  credits: number
  totalSwaps: number
  lastSeen: Date
  createdAt: Date
  updatedAt: Date
  isActive: boolean
  sessionData: {
    currentPage?: string
    enteredAt?: Date
    exitedAt?: Date
  }
}

const UserSchema = new Schema<IUser>(
  {
    telegramId: { type: Number, required: true, unique: true, index: true },
    username: { type: String },
    firstName: { type: String, required: true },
    lastName: { type: String },
    photoUrl: { type: String },
    languageCode: { type: String, default: 'uz' },
    isPremium: { type: Boolean, default: false },
    credits: { type: Number, default: 5 },
    totalSwaps: { type: Number, default: 0 },
    lastSeen: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
    sessionData: {
      currentPage: { type: String },
      enteredAt: { type: Date },
      exitedAt: { type: Date },
    },
  },
  { timestamps: true }
)

export const User = mongoose.model<IUser>('User', UserSchema)
