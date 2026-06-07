import { fal } from '@fal-ai/client'
import fs from 'fs'
import path from 'path'
import { config } from '../config'

fal.config({ credentials: config.falApiKey })

export interface FaceSwapInput {
  targetImageUrl: string
  sourceImageUrl: string
}

export interface FaceSwapResult {
  imageUrl: string
  requestId?: string
}

// Single face swap using FAL AI fal-ai/face-swap
export async function swapSingleFace(input: FaceSwapInput): Promise<FaceSwapResult> {
  if (!config.falApiKey) {
    return mockFaceSwap(input)
  }

  try {
    const result = await fal.subscribe('fal-ai/face-swap', {
      input: {
        base_image_url: input.targetImageUrl,
        swap_image_url: input.sourceImageUrl,
      },
      logs: true,
      onQueueUpdate: (update) => {
        if (update.status === 'IN_PROGRESS') {
          console.log('[FAL] Progress:', update.logs?.map(l => l.message).join(', '))
        }
      },
    })

    const output = result.data as { image?: { url: string }; images?: Array<{ url: string }> }
    const imageUrl = output?.image?.url || output?.images?.[0]?.url || ''
    return { imageUrl, requestId: result.requestId }
  } catch (err) {
    console.error('[FAL] Error:', err)
    throw new Error('FAL AI face swap failed')
  }
}

// Multiple face swap: sequentially apply each face
export async function swapMultipleFaces(
  targetImageUrl: string,
  faces: Array<{ sourceImageUrl: string }>
): Promise<FaceSwapResult> {
  if (!config.falApiKey || faces.length === 0) {
    return mockFaceSwap({ targetImageUrl, sourceImageUrl: faces[0]?.sourceImageUrl || targetImageUrl })
  }

  let currentImageUrl = targetImageUrl
  let lastRequestId: string | undefined

  for (const face of faces) {
    const result = await swapSingleFace({
      targetImageUrl: currentImageUrl,
      sourceImageUrl: face.sourceImageUrl,
    })
    currentImageUrl = result.imageUrl
    lastRequestId = result.requestId
  }

  return { imageUrl: currentImageUrl, requestId: lastRequestId }
}

// Mock for development/testing
function mockFaceSwap(input: FaceSwapInput): FaceSwapResult {
  console.log('[FAL] Mock mode - returning placeholder result for:', input.targetImageUrl)
  return {
    imageUrl: 'https://picsum.photos/seed/faceswap/800/600',
    requestId: `mock_${Date.now()}`,
  }
}

function isLocalhost(url: string): boolean {
  try {
    const { hostname } = new URL(url)
    return hostname === 'localhost' || hostname === '127.0.0.1'
  } catch {
    return false
  }
}

// Rasmni diskdan base64 sifatida o'qiydi (boshqa AI servislari uchun)
export function readLocalFileAsBase64(url: string): { base64: string; mimeType: string } | null {
  try {
    const pathname = new URL(url).pathname.replace(/^\//, '')
    const filePath = path.join(process.cwd(), pathname)
    if (!fs.existsSync(filePath)) return null
    const buffer = fs.readFileSync(filePath)
    const ext = path.extname(filePath).slice(1).toLowerCase() || 'jpg'
    const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg'
    return { base64: buffer.toString('base64'), mimeType }
  } catch {
    return null
  }
}

// Localhost URL'larni FAL AI CDN'ga yuklaydi va ommaviy URL qaytaradi.
// Agar URL allaqachon ommaviy bo'lsa, o'zgarmagan holda qaytaradi.
// Yuklash muvaffaqiyatsiz bo'lsa, asl URL qaytariladi (xato tashlanmaydi).
export async function resolveToPublicUrl(url: string): Promise<string> {
  if (!isLocalhost(url)) return url  // allaqachon ommaviy URL
  if (!config.falApiKey) return url  // mock rejim

  const pathname = new URL(url).pathname.replace(/^\//, '')
  const filePath = path.join(process.cwd(), pathname)

  if (!fs.existsSync(filePath)) {
    console.warn(`[FAL] Local file not found, using original URL: ${filePath}`)
    return url
  }

  const buffer = fs.readFileSync(filePath)
  const ext = path.extname(filePath).slice(1).toLowerCase() || 'jpg'
  const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg'
  const blob = new Blob([buffer], { type: mimeType })
  const file = new File([blob], path.basename(filePath), { type: mimeType })

  try {
    console.log(`[FAL] Uploading to FAL storage: ${path.basename(filePath)}`)
    const publicUrl = await fal.storage.upload(file)
    console.log(`[FAL] Uploaded → ${publicUrl}`)
    return publicUrl
  } catch (err) {
    // FAL storage yuklash muvaffaqiyatsiz bo'lsa — asl URL bilan davom etamiz
    // (Railway deploy'da bu muammo yo'q, URL allaqachon ommaviy bo'ladi)
    console.warn(`[FAL] Storage upload failed (${err instanceof Error ? err.message : err}), using original URL`)
    return url
  }
}
