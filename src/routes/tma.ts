import { Router, Response } from 'express'
import asyncHandler from 'express-async-handler'
import { tmaAuth, AuthRequest } from '../middleware/auth'
import { uploadFace } from '../services/upload'
import { resolveToPublicUrl } from '../services/falAI'
import { orchestrateFaceSwap } from '../services/swapOrchestrator'
import { Category } from '../models/Category'
import { Template } from '../models/Template'
import { Review } from '../models/Review'
import { SwapJob } from '../models/SwapJob'
import { User } from '../models/User'
import { AppConfig } from '../models/AppConfig'
import { config as appConfig } from '../config'

const router = Router()

// ─── Public: App Config ──────────────────────────────────────────────────────

router.get('/config', asyncHandler(async (_req, res: Response) => {
  let cfg = await AppConfig.findOne()
  if (!cfg) cfg = await AppConfig.create({})
  res.json({
    botMode: cfg.botMode,
    creditPerSwap: cfg.creditPerSwap,
    premiumTemplatePrice: cfg.premiumTemplatePrice,
  })
}))

// ─── Protected: User must be authenticated ───────────────────────────────────

router.use(asyncHandler(tmaAuth))

// GET /api/tma/profile
router.get('/profile', asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = req.user!
  const cfg = await AppConfig.findOne() || await AppConfig.create({})
  res.json({
    id: user._id,
    telegramId: user.telegramId,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    photoUrl: user.photoUrl,
    isPremium: user.isPremium,
    credits: user.credits,
    totalSwaps: user.totalSwaps,
    botMode: cfg.botMode,
  })
}))

// GET /api/tma/categories
router.get('/categories', asyncHandler(async (_req, res: Response) => {
  const categories = await Category.find({ isVisible: true }).sort({ order: 1, name: 1 })
  const all = { id: 'all', name: 'Barchasi', slug: 'all', templateCount: await Template.countDocuments({ isVisible: true }) }
  res.json([all, ...categories])
}))

// GET /api/tma/templates
router.get('/templates', asyncHandler(async (req: AuthRequest, res: Response) => {
  const { category, search, page = '1', limit = '20' } = req.query as Record<string, string>
  const filter: Record<string, unknown> = { isVisible: true }
  if (category && category !== 'all') filter.categorySlug = category
  if (search) filter.title = { $regex: search, $options: 'i' }

  const pageNum = Math.max(1, parseInt(page))
  const limitNum = Math.min(50, parseInt(limit))
  const skip = (pageNum - 1) * limitNum

  const [templates, total] = await Promise.all([
    Template.find(filter).sort({ swapCount: -1, createdAt: -1 }).skip(skip).limit(limitNum),
    Template.countDocuments(filter),
  ])

  const cfg = await AppConfig.findOne() || await AppConfig.create({})
  const premiumMode = cfg.botMode === 'C'

  res.json({
    templates: templates.map(t => ({
      id: t._id,
      title: t.title,
      categoryId: t.categoryId,
      categorySlug: t.categorySlug,
      imageUrl: t.imageUrl,
      thumbnailColor: t.thumbnailColor,
      faceCount: t.faceCount,
      isPremium: premiumMode ? t.isPremium : false,
      hairColorOptions: t.hairColorOptions,
      eyeColorOptions: t.eyeColorOptions,
      rating: t.rating,
      reviewCount: t.reviewCount,
      createdAt: t.createdAt,
    })),
    total,
    page: pageNum,
    pages: Math.ceil(total / limitNum),
  })
}))

// GET /api/tma/templates/:id
router.get('/templates/:id', asyncHandler(async (req: AuthRequest, res: Response) => {
  const template = await Template.findOne({ _id: req.params.id, isVisible: true })
  if (!template) { res.status(404).json({ error: 'Template not found' }); return }

  const reviews = await Review.find({ templateId: template._id }).sort({ createdAt: -1 }).limit(20)

  res.json({
    id: template._id,
    title: template.title,
    categorySlug: template.categorySlug,
    imageUrl: template.imageUrl,
    thumbnailColor: template.thumbnailColor,
    faceCount: template.faceCount,
    isPremium: template.isPremium,
    hairColorOptions: template.hairColorOptions,
    eyeColorOptions: template.eyeColorOptions,
    rating: template.rating,
    reviewCount: template.reviewCount,
    reviews: reviews.map(r => ({
      id: r._id,
      authorName: r.authorName,
      authorInitial: r.authorInitial,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
    })),
  })
}))

// POST /api/tma/swap — start a face swap job
router.post('/swap', asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = req.user!
  const { templateId, faceCustomizations } = req.body as {
    templateId: string
    faceCustomizations: Array<{ faceIndex: number; photoUrl: string; hairColor?: string; eyeColor?: string }>
  }

  if (!templateId || !faceCustomizations?.length) {
    res.status(400).json({ error: 'templateId and faceCustomizations required' })
    return
  }

  const template = await Template.findById(templateId)
  if (!template) { res.status(404).json({ error: 'Template not found' }); return }

  const cfg = await AppConfig.findOne() || await AppConfig.create({})

  // Mode A: deduct credit
  if (cfg.botMode === 'A') {
    if (user.credits < cfg.creditPerSwap) {
      res.status(402).json({ error: 'Insufficient credits' })
      return
    }
    await User.findByIdAndUpdate(user._id, { $inc: { credits: -cfg.creditPerSwap } })
  }

  // Mode C: check if premium template requires payment
  if (cfg.botMode === 'C' && template.isPremium && !user.isPremium) {
    res.status(402).json({ error: 'Premium template requires upgrade' })
    return
  }

  const job = await SwapJob.create({
    userId: user._id,
    telegramId: user.telegramId,
    templateId: template._id,
    templateTitle: template.title,
    status: 'pending',
    faceCustomizations,
  })

  // Start async processing
  processSwapJob(job._id.toString(), template.imageUrl, faceCustomizations).catch(console.error)

  res.json({ jobId: job._id, status: 'pending' })
}))

// GET /api/tma/swap/:jobId — poll job status
router.get('/swap/:jobId', asyncHandler(async (req: AuthRequest, res: Response) => {
  const job = await SwapJob.findOne({ _id: req.params.jobId, telegramId: req.telegramId })
  if (!job) { res.status(404).json({ error: 'Job not found' }); return }

  res.json({
    jobId: job._id,
    status: job.status,
    progress: job.progress,
    resultImageUrl: job.resultImageUrl,
    errorMessage: job.errorMessage,
    templateTitle: job.templateTitle,
  })
}))

// GET /api/tma/history — user's swap history
router.get('/history', asyncHandler(async (req: AuthRequest, res: Response) => {
  const jobs = await SwapJob.find({ telegramId: req.telegramId, status: 'done' })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('templateId', 'title thumbnailColor faceCount categorySlug')

  res.json(jobs.map(j => ({
    id: j._id,
    status: j.status,
    resultImageUrl: j.resultImageUrl,
    templateTitle: j.templateTitle,
    template: j.templateId,
    createdAt: j.createdAt,
  })))
}))

// POST /api/tma/reviews — post a review
router.post('/reviews', asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = req.user!
  const { templateId, rating, comment } = req.body as { templateId: string; rating: number; comment: string }

  if (!templateId || !rating || !comment) {
    res.status(400).json({ error: 'templateId, rating, and comment required' })
    return
  }

  const template = await Template.findById(templateId)
  if (!template) { res.status(404).json({ error: 'Template not found' }); return }

  const existing = await Review.findOne({ templateId, userId: user._id })
  if (existing) { res.status(409).json({ error: 'You already reviewed this template' }); return }

  const review = await Review.create({
    templateId,
    userId: user._id,
    telegramId: user.telegramId,
    authorName: user.firstName + (user.lastName ? ` ${user.lastName}` : ''),
    authorInitial: user.firstName[0].toUpperCase(),
    rating: Math.min(5, Math.max(1, Math.round(rating))),
    comment: comment.trim().slice(0, 500),
  })

  // Update template rating
  const allReviews = await Review.find({ templateId })
  const avgRating = allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length
  await Template.findByIdAndUpdate(templateId, {
    rating: Math.round(avgRating * 10) / 10,
    reviewCount: allReviews.length,
  })

  res.status(201).json({ id: review._id, authorName: review.authorName, rating: review.rating, comment: review.comment })
}))

// POST /api/tma/upload-face — upload user face photo
router.post('/upload-face', (req: AuthRequest, res: Response) => {
  uploadFace(req, res, (err) => {
    if (err) { res.status(400).json({ error: err.message }); return }
    if (!req.file) { res.status(400).json({ error: 'No file uploaded' }); return }
    const baseUrl = appConfig.backendPublicUrl || `${req.protocol}://${req.get('host')}`
    const photoUrl = `${baseUrl}/uploads/faces/${req.file.filename}`
    res.json({ photoUrl })
  })
})

// ─── Background processor ────────────────────────────────────────────────────

async function processSwapJob(
  jobId: string,
  templateImageUrl: string,
  faceCustomizations: Array<{ faceIndex: number; photoUrl: string }>
): Promise<void> {
  try {
    await SwapJob.findByIdAndUpdate(jobId, { status: 'processing', progress: 10 })

    // Localhost URL'larni FAL AI CDN'ga yuklash (AI servislari ularga kira olishi uchun)
    const publicTemplateUrl = await resolveToPublicUrl(templateImageUrl)
    const sortedFaces = faceCustomizations.sort((a, b) => a.faceIndex - b.faceIndex)
    const publicFaces = await Promise.all(
      sortedFaces.map(async f => ({
        faceIndex: f.faceIndex,
        sourceImageUrl: await resolveToPublicUrl(f.photoUrl),
      }))
    )

    await SwapJob.findByIdAndUpdate(jobId, { progress: 15 })

    // Ko'p yuz uchun: har bir yuzni ketma-ket almashtirish
    // Har bir bosqichda Gemini+FAL+Kling orchestrator ishlatiladi
    let currentImageUrl = publicTemplateUrl
    const jobLog = (msg: string) => console.log(`[Job:${jobId}] ${msg}`)

    for (let i = 0; i < publicFaces.length; i++) {
      const face = publicFaces[i]
      jobLog(`Yuz ${i + 1}/${publicFaces.length} almashtirilmoqda...`)

      const orchestResult = await orchestrateFaceSwap(
        currentImageUrl,
        face.sourceImageUrl,
        jobLog
      )
      currentImageUrl = orchestResult.imageUrl
      jobLog(`Yuz ${i + 1} tayyor (${orchestResult.usedAI}, sifat: ${orchestResult.qualityScore})`)

      // Oraliq progress yangilanishi
      const progress = 20 + Math.round((i + 1) / publicFaces.length * 75)
      await SwapJob.findByIdAndUpdate(jobId, { progress })
    }

    const result = { imageUrl: currentImageUrl }

    await SwapJob.findByIdAndUpdate(jobId, {
      status: 'done',
      progress: 100,
      resultImageUrl: result.imageUrl,
      completedAt: new Date(),
    })

    // Increment user swap count and template swap count
    const job = await SwapJob.findById(jobId)
    if (job) {
      await User.findByIdAndUpdate(job.userId, { $inc: { totalSwaps: 1 } })
      await Template.findByIdAndUpdate(job.templateId, { $inc: { swapCount: 1 } })
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    await SwapJob.findByIdAndUpdate(jobId, {
      status: 'error',
      errorMessage: message,
    })
    console.error('[SwapJob] Error:', message)
  }
}

export default router
