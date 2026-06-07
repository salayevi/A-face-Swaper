import { Router, Request, Response } from 'express'
import asyncHandler from 'express-async-handler'
import { adminAuth } from '../middleware/auth'
import { uploadTemplate } from '../services/upload'
import { User } from '../models/User'
import { Template } from '../models/Template'
import { Category } from '../models/Category'
import { SwapJob } from '../models/SwapJob'
import { AppConfig } from '../models/AppConfig'
import { config as appConfig } from '../config'

const router = Router()

router.use(adminAuth)

// ─── Stats / KPIs ─────────────────────────────────────────────────────────────

router.get('/stats', asyncHandler(async (_req: Request, res: Response) => {
  const now = new Date()
  const todayStart = new Date(now.setHours(0, 0, 0, 0))
  const weekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
  const monthStart = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

  const [totalUsers, todayActive, totalSwaps, weekSwaps, onlineUsers] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ lastSeen: { $gte: todayStart } }),
    SwapJob.countDocuments({ status: 'done' }),
    SwapJob.countDocuments({ status: 'done', createdAt: { $gte: weekStart } }),
    User.countDocuments({ lastSeen: { $gte: new Date(Date.now() - 5 * 60 * 1000) } }),
  ])

  // Activity last 7 days
  const days = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh']
  const activityData = await Promise.all(
    Array.from({ length: 7 }, async (_, i) => {
      const start = new Date(Date.now() - (6 - i) * 24 * 60 * 60 * 1000)
      start.setHours(0, 0, 0, 0)
      const end = new Date(start)
      end.setHours(23, 59, 59, 999)
      const [users, swaps] = await Promise.all([
        User.countDocuments({ createdAt: { $gte: start, $lte: end } }),
        SwapJob.countDocuments({ status: 'done', createdAt: { $gte: start, $lte: end } }),
      ])
      return { date: days[start.getDay()], users, swaps }
    })
  )

  // Category breakdown
  const catStats = await SwapJob.aggregate([
    { $match: { status: 'done' } },
    { $lookup: { from: 'templates', localField: 'templateId', foreignField: '_id', as: 'template' } },
    { $unwind: '$template' },
    { $group: { _id: '$template.categorySlug', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 6 },
  ])

  const categoryColors = ['#6366F1', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899', '#06B6D4']
  const categoryData = catStats.map((c, i) => ({
    name: c._id,
    value: c.count,
    color: categoryColors[i % categoryColors.length],
  }))

  const monthUsers = await User.countDocuments({ createdAt: { $gte: monthStart } })

  const usersSpark = activityData.map(d => d.users)
  const swapsSpark = activityData.map(d => d.swaps)

  res.json({
    kpis: [
      { label: 'Jami Foydalanuvchi', value: totalUsers, change: `+${monthUsers} bu oy`, changeType: 'up', color: '#6366F1', sparkData: usersSpark },
      { label: 'Bugun Faol', value: todayActive, change: `Online: ${onlineUsers}`, changeType: 'up', color: '#10B981', sparkData: swapsSpark },
      { label: 'Jami Swap', value: totalSwaps, change: `+${weekSwaps} bu hafta`, changeType: 'up', color: '#8B5CF6', sparkData: swapsSpark },
      { label: 'Online', value: onlineUsers, change: 'Real vaqt', changeType: 'up', color: '#F59E0B', sparkData: Array.from({ length: 7 }, () => onlineUsers) },
    ],
    activityData,
    categoryData,
  })
}))

// ─── Users ────────────────────────────────────────────────────────────────────

router.get('/users', asyncHandler(async (req: Request, res: Response) => {
  const { page = '1', limit = '50', search } = req.query as Record<string, string>
  const pageNum = Math.max(1, parseInt(page))
  const limitNum = Math.min(100, parseInt(limit))
  const filter: Record<string, unknown> = {}
  if (search) {
    filter.$or = [
      { firstName: { $regex: search, $options: 'i' } },
      { username: { $regex: search, $options: 'i' } },
    ]
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ lastSeen: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum),
    User.countDocuments(filter),
  ])

  const onlineThreshold = new Date(Date.now() - 5 * 60 * 1000)
  const colors = ['#6366F1', '#EC4899', '#10B981', '#F59E0B', '#06B6D4', '#8B5CF6']

  res.json({
    users: users.map((u, i) => ({
      id: u._id,
      telegramId: u.telegramId,
      name: `${u.firstName}${u.lastName ? ` ${u.lastName}` : ''}`,
      username: u.username,
      initial: u.firstName[0]?.toUpperCase() || '?',
      color: colors[i % colors.length],
      status: u.lastSeen > onlineThreshold ? 'online' : 'offline',
      tier: u.isPremium ? 'premium' : 'free',
      swaps: u.totalSwaps,
      credits: u.credits,
      lastSeen: u.lastSeen,
      createdAt: u.createdAt,
    })),
    total,
    page: pageNum,
    pages: Math.ceil(total / limitNum),
  })
}))

// ─── Templates ────────────────────────────────────────────────────────────────

router.get('/templates', asyncHandler(async (_req: Request, res: Response) => {
  const [templates, categories] = await Promise.all([
    Template.find().sort({ createdAt: -1 }),
    Category.find().lean(),
  ])
  const catNameMap = Object.fromEntries(categories.map(c => [c.slug, c.name]))

  res.json(templates.map(t => ({
    id: t._id,
    title: t.title,
    category: catNameMap[t.categorySlug] || t.categorySlug,
    categorySlug: t.categorySlug,
    thumbnailColor: t.thumbnailColor,
    faceCount: t.faceCount,
    isPremium: t.isPremium,
    isVisible: t.isVisible,
    rating: t.rating,
    swapCount: t.swapCount,
    uploadedAt: t.createdAt,
  })))
}))

router.post('/templates', (req: Request, res: Response) => {
  uploadTemplate(req, res, async (err) => {
    if (err) { res.status(400).json({ error: err.message }); return }
    if (!req.file) { res.status(400).json({ error: 'Image file required' }); return }

    const { title, categorySlug, faceCount, isPremium, thumbnailColor } = req.body as {
      title: string
      categorySlug: string
      faceCount: string
      isPremium: string
      thumbnailColor?: string
    }

    if (!title || !categorySlug || !faceCount) {
      res.status(400).json({ error: 'title, categorySlug, faceCount required' })
      return
    }

    const baseUrl = appConfig.backendPublicUrl || `${req.protocol}://${req.get('host')}`
    const imageUrl = `${baseUrl}/uploads/templates/${req.file.filename}`

    // Ensure category exists
    let category = await Category.findOne({ slug: categorySlug })
    if (!category) {
      category = await Category.create({
        name: categorySlug.charAt(0).toUpperCase() + categorySlug.slice(1),
        slug: categorySlug,
        isVisible: true,
        templateCount: 0,
      })
    }

    const colors = ['#6366F1', '#EC4899', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4']
    const template = await Template.create({
      title,
      categoryId: category._id,
      categorySlug,
      imageUrl,
      thumbnailColor: thumbnailColor || colors[Math.floor(Math.random() * colors.length)],
      faceCount: Math.min(10, Math.max(1, parseInt(faceCount))),
      isPremium: isPremium === 'true',
    })

    await Category.findByIdAndUpdate(category._id, {
      $inc: { templateCount: 1 },
      $set: { isVisible: true },
    })

    res.status(201).json({
      id: template._id,
      title: template.title,
      category: category.name,
      categorySlug: template.categorySlug,
      thumbnailColor: template.thumbnailColor,
      faceCount: template.faceCount,
      isPremium: template.isPremium,
      isVisible: template.isVisible,
      rating: template.rating,
      swapCount: template.swapCount,
      uploadedAt: template.createdAt,
    })
  })
})

router.put('/templates/:id', asyncHandler(async (req: Request, res: Response) => {
  const allowed = ['title', 'categorySlug', 'faceCount', 'isPremium', 'isVisible', 'thumbnailColor', 'hairColorOptions', 'eyeColorOptions']
  const updates: Record<string, unknown> = {}
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key]
  }

  if (updates.categorySlug) {
    let category = await Category.findOne({ slug: updates.categorySlug as string })
    if (!category) {
      category = await Category.create({
        name: (updates.categorySlug as string).charAt(0).toUpperCase() + (updates.categorySlug as string).slice(1),
        slug: updates.categorySlug as string,
        isVisible: true,
        templateCount: 1,
      })
    }
    updates.categoryId = category._id
  }

  const template = await Template.findByIdAndUpdate(req.params.id, updates, { new: true })
  if (!template) { res.status(404).json({ error: 'Template not found' }); return }
  res.json(template)
}))

router.delete('/templates/:id', asyncHandler(async (req: Request, res: Response) => {
  const template = await Template.findByIdAndDelete(req.params.id)
  if (!template) { res.status(404).json({ error: 'Template not found' }); return }
  await Category.findByIdAndUpdate(template.categoryId, { $inc: { templateCount: -1 } })
  res.json({ success: true })
}))

// ─── Categories ───────────────────────────────────────────────────────────────

router.get('/categories', asyncHandler(async (_req: Request, res: Response) => {
  const categories = await Category.find().sort({ order: 1, name: 1 })
  res.json(categories)
}))

router.post('/categories', asyncHandler(async (req: Request, res: Response) => {
  const { name, slug } = req.body as { name: string; slug: string }
  if (!name || !slug) { res.status(400).json({ error: 'name and slug required' }); return }

  const existing = await Category.findOne({ slug })
  if (existing) { res.status(409).json({ error: 'Category slug already exists' }); return }

  const category = await Category.create({ name, slug, isVisible: false, templateCount: 0 })
  res.status(201).json(category)
}))

router.delete('/categories/:id', asyncHandler(async (req: Request, res: Response) => {
  const count = await Template.countDocuments({ categoryId: req.params.id })
  if (count > 0) {
    res.status(409).json({ error: `Cannot delete: category has ${count} templates` })
    return
  }
  await Category.findByIdAndDelete(req.params.id)
  res.json({ success: true })
}))

// ─── Settings ─────────────────────────────────────────────────────────────────

router.get('/settings', asyncHandler(async (_req: Request, res: Response) => {
  let cfg = await AppConfig.findOne()
  if (!cfg) cfg = await AppConfig.create({})
  res.json(cfg)
}))

router.put('/settings', asyncHandler(async (req: Request, res: Response) => {
  const allowed = ['botMode', 'creditPerSwap', 'creditPackagePrice', 'premiumTemplatePrice', 'aiProviders']
  const updates: Record<string, unknown> = {}
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key]
  }

  let cfg = await AppConfig.findOne()
  if (!cfg) {
    cfg = await AppConfig.create(updates)
  } else {
    cfg = await AppConfig.findByIdAndUpdate(cfg._id, updates, { new: true }) || cfg
  }
  res.json(cfg)
}))

export default router
