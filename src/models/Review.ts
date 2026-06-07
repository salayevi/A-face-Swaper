import mongoose, { Schema, Document } from 'mongoose'

export interface IReview extends Document {
  templateId: mongoose.Types.ObjectId
  userId: mongoose.Types.ObjectId
  telegramId: number
  authorName: string
  authorInitial: string
  rating: number
  comment: string
  createdAt: Date
}

const ReviewSchema = new Schema<IReview>(
  {
    templateId: { type: Schema.Types.ObjectId, ref: 'Template', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    telegramId: { type: Number, required: true },
    authorName: { type: String, required: true },
    authorInitial: { type: String, required: true, maxlength: 1 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, maxlength: 500 },
  },
  { timestamps: true }
)

ReviewSchema.index({ templateId: 1, userId: 1 }, { unique: true })

export const Review = mongoose.model<IReview>('Review', ReviewSchema)
