import { GoogleGenerativeAI } from '@google/generative-ai'
import fs from 'fs'
import path from 'path'
import { config } from '../config'

let _client: GoogleGenerativeAI | null = null

function getClient(): GoogleGenerativeAI | null {
  if (!config.geminiApiKey) return null
  if (!_client) _client = new GoogleGenerativeAI(config.geminiApiKey)
  return _client
}

export interface ImageAnalysis {
  faceCount: number
  facePositions: string[]
  lighting: string
  skinTone: string
  imageStyle: string
  quality: 'low' | 'medium' | 'high'
  notes: string
}

async function fetchImageAsBase64(imageUrl: string): Promise<{ data: string; mimeType: string }> {
  try {
    const parsed = new URL(imageUrl)
    if (['localhost', '127.0.0.1'].includes(parsed.hostname)) {
      const filePath = path.join(process.cwd(), parsed.pathname.replace(/^\//, ''))
      const buffer = fs.readFileSync(filePath)
      const ext = path.extname(filePath).slice(1).toLowerCase()
      const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg'
      return { data: buffer.toString('base64'), mimeType }
    }
  } catch { /* not a localhost URL */ }

  const res = await fetch(imageUrl)
  const buffer = await res.arrayBuffer()
  const mimeType = res.headers.get('content-type') || 'image/jpeg'
  return { data: Buffer.from(buffer).toString('base64'), mimeType }
}

function parseJsonFromText(text: string): Record<string, unknown> | null {
  const match = text.match(/\{[\s\S]*\}/)
  if (!match) return null
  try { return JSON.parse(match[0]) } catch { return null }
}

// Rasmni yuz almashtirish uchun tahlil qiladi
export async function analyzeImageForFaceSwap(imageUrl: string): Promise<ImageAnalysis | null> {
  const client = getClient()
  if (!client) return null

  try {
    const { data, mimeType } = await fetchImageAsBase64(imageUrl)
    const model = client.getGenerativeModel({ model: 'gemini-2.0-flash' })

    const result = await model.generateContent([
      { inlineData: { data, mimeType } },
      `You are an expert computer vision analyst specializing in face swap AI.
Analyze this image and respond ONLY with valid JSON (no markdown, no explanation):
{
  "faceCount": <integer, number of human faces>,
  "facePositions": ["center"|"left"|"right"|"top"|"bottom"|"multiple"],
  "lighting": "natural"|"studio"|"harsh"|"soft"|"low"|"mixed",
  "skinTone": "fair"|"medium"|"olive"|"dark",
  "imageStyle": "photorealistic"|"artistic"|"illustration"|"cinematic"|"cartoon",
  "quality": "low"|"medium"|"high",
  "notes": "<key insight for face swap accuracy, 1 sentence>"
}`,
    ])

    const parsed = parseJsonFromText(result.response.text())
    if (!parsed) return null
    return parsed as unknown as ImageAnalysis
  } catch (err) {
    console.warn('[Gemini] Image analysis failed:', err instanceof Error ? err.message : err)
    return null
  }
}

// Natija rasmining sifatini tekshiradi
export async function verifySwapQuality(
  resultUrl: string
): Promise<{ quality: 'poor' | 'acceptable' | 'good'; reason: string }> {
  const client = getClient()
  if (!client) return { quality: 'good', reason: 'Gemini not configured' }

  try {
    const { data, mimeType } = await fetchImageAsBase64(resultUrl)
    const model = client.getGenerativeModel({ model: 'gemini-2.0-flash' })

    const result = await model.generateContent([
      { inlineData: { data, mimeType } },
      `You are a quality inspector for AI face swap results.
Look at this image and determine if the face swap looks natural and high quality.
Respond ONLY with valid JSON (no markdown):
{
  "quality": "poor"|"acceptable"|"good",
  "reason": "<one sentence explanation>"
}`,
    ])

    const parsed = parseJsonFromText(result.response.text())
    if (!parsed) return { quality: 'acceptable', reason: 'Could not parse response' }
    return parsed as unknown as { quality: 'poor' | 'acceptable' | 'good'; reason: string }
  } catch (err) {
    console.warn('[Gemini] Quality check failed:', err instanceof Error ? err.message : err)
    return { quality: 'acceptable', reason: 'Verification skipped' }
  }
}
