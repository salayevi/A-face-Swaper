import mongoose, { Schema, Document } from 'mongoose'

export type SwapJobStatus = 'pending' | 'processing' | 'done' | 'error'

export interface IFaceCustomization {
  faceIndex: number
  photoUrl: string
  hairColor?: string
  eyeColor?: string
}

export interface ISwapJob extends Document {
  userId: mongoose.Types.ObjectId
  telegramId: number
  templateId: mongoose.Types.ObjectId
  templateTitle: string
  status: SwapJobStatus
  progress: number
  faceCustomizations: IFaceCustomization[]
  resultImageUrl?: string
  errorMessage?: string
  falRequestId?: string
  createdAt: Date
  updatedAt: Date
  completedAt?: Date
}

const FaceCustomizationSchema = new Schema<IFaceCustomization>({
  faceIndex: { type: Number, required: true },
  photoUrl: { type: String, required: true },
  hairColor: { type: String },
  eyeColor: { type: String },
})

const SwapJobSchema = new Schema<ISwapJob>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    telegramId: { type: Number, required: true, index: true },
    templateId: { type: Schema.Types.ObjectId, ref: 'Template', required: true },
    templateTitle: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'done', 'error'],
      default: 'pending',
      index: true,
    },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    faceCustomizations: [FaceCustomizationSchema],
    resultImageUrl: { type: String },
    errorMessage: { type: String },
    falRequestId: { type: String },
    completedAt: { type: Date },
  },
  { timestamps: true }
)

export const SwapJob = mongoose.model<ISwapJob>('SwapJob', SwapJobSchema)
