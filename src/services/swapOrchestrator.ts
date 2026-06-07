/**
 * Multi-AI Face Swap Orchestrator
 *
 * Pipeline:
 *   Stage 1 — Gemini: template + face rasmlarini parallel tahlil qiladi
 *   Stage 2 — Swap:   FAL AI (birlamchi) → Kling AI (zahira)
 *   Stage 3 — Gemini: natija sifatini tekshiradi; sifat past bo'lsa Kling AI bilan qayta urinadi
 */

import { analyzeImageForFaceSwap, verifySwapQuality, type ImageAnalysis } from './geminiAI'
import { swapSingleFace } from './falAI'
import { klingFaceSwap } from './klingAI'
import { config } from '../config'

export interface OrchestrationResult {
  imageUrl: string
  usedAI: string
  templateAnalysis: ImageAnalysis | null
  qualityScore: 'poor' | 'acceptable' | 'good'
  stages: string[]
}

export async function orchestrateFaceSwap(
  targetImageUrl: string,
  sourceImageUrl: string,
  log: (msg: string) => void = console.log
): Promise<OrchestrationResult> {
  const stages: string[] = []
  const step = (msg: string) => { stages.push(msg); log(`[Orchestrator] ${msg}`) }

  // ─── Stage 1: Parallel Gemini Analysis ─────────────────────────────────────
  step('Stage 1 — Gemini: rasmlarni tahlil qilmoqda...')

  const [tResult, fResult] = await Promise.allSettled([
    analyzeImageForFaceSwap(targetImageUrl),
    analyzeImageForFaceSwap(sourceImageUrl),
  ])

  const templateAnalysis = tResult.status === 'fulfilled' ? tResult.value : null
  const faceAnalysis = fResult.status === 'fulfilled' ? fResult.value : null

  if (templateAnalysis) {
    step(`Shablon: ${templateAnalysis.imageStyle}, ${templateAnalysis.faceCount} yuz, yorug'lik=${templateAnalysis.lighting}`)
  } else {
    step('Gemini tahlili o\'tkazib yuborildi (kalit yo\'q yoki xato)')
  }

  if (faceAnalysis) {
    step(`Foydalanuvchi yuzi: sifat=${faceAnalysis.quality}, tus=${faceAnalysis.skinTone}`)
    if (faceAnalysis.faceCount === 0) {
      step('Ogohlantirish: yuklangan rasmda yuz aniqlanmadi')
    }
  }

  // ─── Stage 2: Face Swap (FAL AI → Kling AI) ────────────────────────────────
  let resultUrl: string | null = null
  let usedAI = ''

  // 2a: FAL AI
  if (config.falApiKey) {
    step('Stage 2a — FAL AI: yuz almashtirilmoqda...')
    try {
      const r = await swapSingleFace({ targetImageUrl, sourceImageUrl })
      resultUrl = r.imageUrl
      usedAI = 'FAL AI'
      step('FAL AI: muvaffaqiyatli!')
    } catch (err) {
      step(`FAL AI: xato — ${err instanceof Error ? err.message : 'noma\'lum'}`)
    }
  }

  // 2b: Kling AI (agar FAL AI muvaffaqiyatsiz bo'lsa yoki sozlanmagan bo'lsa)
  if (!resultUrl && config.klingAccessKey) {
    step('Stage 2b — Kling AI: yuz almashtirilmoqda...')
    try {
      resultUrl = await klingFaceSwap(targetImageUrl, sourceImageUrl)
      usedAI = 'Kling AI'
      step('Kling AI: muvaffaqiyatli!')
    } catch (err) {
      step(`Kling AI: xato — ${err instanceof Error ? err.message : 'noma\'lum'}`)
    }
  }

  if (!resultUrl) {
    throw new Error('Barcha AI servislari muvaffaqiyatsiz — almashtirish amalga oshmadi')
  }

  // ─── Stage 3: Gemini Quality Verification ──────────────────────────────────
  let qualityScore: 'poor' | 'acceptable' | 'good' = 'good'

  if (config.geminiApiKey) {
    step('Stage 3 — Gemini: natija sifatini tekshirmoqda...')
    const qCheck = await verifySwapQuality(resultUrl)
    qualityScore = qCheck.quality
    step(`Sifat: ${qCheck.quality} — ${qCheck.reason}`)

    // Sifat past bo'lsa va faqat FAL AI ishlatilgan bo'lsa → Kling AI bilan qayta urinish
    if (qCheck.quality === 'poor' && usedAI === 'FAL AI' && config.klingAccessKey) {
      step('Sifat past — Kling AI bilan qayta urinilmoqda...')
      try {
        const betterUrl = await klingFaceSwap(targetImageUrl, sourceImageUrl)
        const betterQ = await verifySwapQuality(betterUrl)
        step(`Kling AI qayta urinish sifati: ${betterQ.quality}`)
        if (betterQ.quality !== 'poor') {
          resultUrl = betterUrl
          usedAI = 'Kling AI (sifat qayta urinishi)'
          qualityScore = betterQ.quality
        } else {
          step('Kling AI natijasi ham past sifatli — FAL AI natijasi saqlanadi')
        }
      } catch (err) {
        step(`Kling AI qayta urinish muvaffaqiyatsiz: ${err instanceof Error ? err.message : ''}`)
      }
    }
  } else {
    step('Stage 3 — Gemini kalit yo\'q, sifat tekshiruvi o\'tkazib yuborildi')
  }

  return { imageUrl: resultUrl, usedAI, templateAnalysis, qualityScore, stages }
}
