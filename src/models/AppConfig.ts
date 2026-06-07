import mongoose, { Schema, Document } from 'mongoose'

export type BotMode = 'A' | 'B' | 'C'

export interface IAIProvider {
  id: string
  name: string
  description: string
  enabled: boolean
  apiKey: string
  icon: string
}

export interface IAppConfig extends Document {
  botMode: BotMode
  creditPerSwap: number
  creditPackagePrice: number
  premiumTemplatePrice: number
  aiProviders: IAIProvider[]
  updatedAt: Date
}

const AIProviderSchema = new Schema<IAIProvider>({
  id: { type: String, required: true },
  name: { type: String, required: true },
  description: { type: String },
  enabled: { type: Boolean, default: false },
  apiKey: { type: String, default: '' },
  icon: { type: String, default: '🤖' },
})

const AppConfigSchema = new Schema<IAppConfig>(
  {
    botMode: { type: String, enum: ['A', 'B', 'C'], default: 'C' },
    creditPerSwap: { type: Number, default: 1 },
    creditPackagePrice: { type: Number, default: 9.99 },
    premiumTemplatePrice: { type: Number, default: 2.99 },
    aiProviders: {
      type: [AIProviderSchema],
      default: [
        { id: 'fal', name: 'FAL AI', description: "Asosiy yuz almashtirish modeli", enabled: true, apiKey: '', icon: '🤖' },
        { id: 'kling', name: 'Kling AI', description: 'Tezkor qayta ishlash', enabled: false, apiKey: '', icon: '⚡' },
      ],
    },
  },
  { timestamps: true }
)

export const AppConfig = mongoose.model<IAppConfig>('AppConfig', AppConfigSchema)
