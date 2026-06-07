import axios, { AxiosError } from 'axios'
import jwt from 'jsonwebtoken'
import { config } from '../config'
import { readLocalFileAsBase64 } from './falAI'

const KLING_BASE = 'https://api.klingai.com'
const POLL_INTERVAL_MS = 5000
const MAX_WAIT_MS = 3 * 60 * 1000 // 3 daqiqa

// Kling AI HS256 JWT autentifikatsiya tokeni
function makeToken(): string {
  const { klingAccessKey, klingSecretKey } = config
  if (!klingAccessKey || !klingSecretKey) throw new Error('Kling AI credentials not set')

  const now = Math.floor(Date.now() / 1000)
  return jwt.sign(
    { iss: klingAccessKey, exp: now + 1800, nbf: now - 5 },
    klingSecretKey,
    { algorithm: 'HS256', header: { alg: 'HS256', typ: 'JWT', kid: klingAccessKey } } as Parameters<typeof jwt.sign>[2]
  )
}

async function klingPost<T>(endpoint: string, body: unknown): Promise<T> {
  const res = await axios.post<T>(`${KLING_BASE}${endpoint}`, body, {
    headers: { Authorization: `Bearer ${makeToken()}`, 'Content-Type': 'application/json' },
    timeout: 30_000,
  })
  return res.data
}

async function klingGet<T>(endpoint: string): Promise<T> {
  const res = await axios.get<T>(`${KLING_BASE}${endpoint}`, {
    headers: { Authorization: `Bearer ${makeToken()}` },
    timeout: 15_000,
  })
  return res.data
}

interface KlingTaskResponse {
  code: number
  message: string
  data: { task_id: string; task_status: string; task_status_msg?: string }
}

interface KlingPollResponse {
  code: number
  message: string
  data: {
    task_id: string
    task_status: 'submitted' | 'processing' | 'succeed' | 'failed'
    task_status_msg?: string
    task_result?: { images?: Array<{ url: string; index: number }> }
  }
}

function imageField(urlKey: string, base64Key: string, url: string): Record<string, string> {
  // Localhost URL'lar uchun base64, ommaviy URL'lar uchun URL fieldini ishlatadi
  try {
    const { hostname } = new URL(url)
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      const data = readLocalFileAsBase64(url)
      if (data) return { [base64Key]: `data:${data.mimeType};base64,${data.base64}` }
    }
  } catch { /* invalid URL */ }
  return { [urlKey]: url }
}

// Kling AI yuz almashtirish (asinxron task)
export async function klingFaceSwap(
  targetImageUrl: string,
  sourceImageUrl: string
): Promise<string> {
  if (!config.klingAccessKey || !config.klingSecretKey) {
    throw new Error('Kling AI not configured')
  }

  console.log('[Kling] Submitting face swap task...')

  const requestBody = {
    ...imageField('base_image_url', 'base_image', targetImageUrl),
    ...imageField('swap_image_url', 'swap_image', sourceImageUrl),
  }

  let taskId: string
  try {
    const submit = await klingPost<KlingTaskResponse>('/v1/images/face-swap', requestBody)

    if (submit.code !== 0 || !submit.data?.task_id) {
      throw new Error(`Kling API error: ${submit.message} (code ${submit.code})`)
    }
    taskId = submit.data.task_id
  } catch (err) {
    if (err instanceof AxiosError) {
      throw new Error(`Kling AI request failed: ${err.response?.data?.message || err.message}`)
    }
    throw err
  }

  console.log(`[Kling] Task submitted: ${taskId}`)

  // Natija tayyor bo'lgunga qadar polling
  const deadline = Date.now() + MAX_WAIT_MS
  let attempt = 0

  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, POLL_INTERVAL_MS))
    attempt++

    try {
      const poll = await klingGet<KlingPollResponse>(`/v1/images/face-swap/${taskId}`)
      const task = poll.data

      if (task.task_status === 'succeed') {
        const imageUrl = task.task_result?.images?.[0]?.url
        if (!imageUrl) throw new Error('Kling AI: empty result images')
        console.log(`[Kling] Completed (attempt ${attempt}): ${imageUrl}`)
        return imageUrl
      }

      if (task.task_status === 'failed') {
        throw new Error(`Kling AI task failed: ${task.task_status_msg || 'Unknown'}`)
      }

      console.log(`[Kling] Polling ${attempt}... status: ${task.task_status}`)
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Kling AI task failed')) throw err
      console.warn(`[Kling] Poll error (attempt ${attempt}):`, err instanceof Error ? err.message : err)
    }
  }

  throw new Error(`Kling AI: Timeout after ${MAX_WAIT_MS / 1000}s`)
}
