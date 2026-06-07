import mongoose, { Schema, Document } from 'mongoose'

export interface ITemplate extends Document {
  title: string
  categoryId: mongoose.Types.ObjectId
  categorySlug: string
  imageUrl: string
  thumbnailColor: string
  faceCount: number
  isPremium: boolean
  hairColorOptions: string[]
  eyeColorOptions: string[]
  rating: number
  reviewCount: number
  swapCount: number
  isVisible: boolean
  createdAt: Date
  updatedAt: Date
}

const TemplateSchema = new Schema<ITemplate>(
  {
    title: { type: String, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    categorySlug: { type: String, required: true, index: true },
    imageUrl: { type: String, required: true },
    thumbnailColor: { type: String, default: '#6366F1' },
    faceCount: { type: Number, required: true, min: 1, max: 10 },
    isPremium: { type: Boolean, default: false },
    hairColorOptions: {
      type: [String],
      default: ['#1a1a1a', '#4a3728', '#c8a96e', '#d4a017', '#e63946', '#808080'],
    },
    eyeColorOptions: {
      type: [String],
      default: ['#4a3728', '#1e90ff', '#228b22', '#c8a96e', '#9b59b6', '#20b2aa'],
    },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    swapCount: { type: Number, default: 0 },
    isVisible: { type: Boolean, default: true },
  },
  { timestamps: true }
)

export const Template = mongoose.model<ITemplate>('Template', TemplateSchema)
