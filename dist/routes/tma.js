"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_async_handler_1 = __importDefault(require("express-async-handler"));
const auth_1 = require("../middleware/auth");
const upload_1 = require("../services/upload");
const falAI_1 = require("../services/falAI");
const Category_1 = require("../models/Category");
const Template_1 = require("../models/Template");
const Review_1 = require("../models/Review");
const SwapJob_1 = require("../models/SwapJob");
const User_1 = require("../models/User");
const AppConfig_1 = require("../models/AppConfig");
const router = (0, express_1.Router)();
// ─── Public: App Config ──────────────────────────────────────────────────────
router.get('/config', (0, express_async_handler_1.default)(async (_req, res) => {
    let cfg = await AppConfig_1.AppConfig.findOne();
    if (!cfg)
        cfg = await AppConfig_1.AppConfig.create({});
    res.json({
        botMode: cfg.botMode,
        creditPerSwap: cfg.creditPerSwap,
        premiumTemplatePrice: cfg.premiumTemplatePrice,
    });
}));
// ─── Protected: User must be authenticated ───────────────────────────────────
router.use((0, express_async_handler_1.default)(auth_1.tmaAuth));
// GET /api/tma/profile
router.get('/profile', (0, express_async_handler_1.default)(async (req, res) => {
    const user = req.user;
    const cfg = await AppConfig_1.AppConfig.findOne() || await AppConfig_1.AppConfig.create({});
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
    });
}));
// GET /api/tma/categories
router.get('/categories', (0, express_async_handler_1.default)(async (_req, res) => {
    const categories = await Category_1.Category.find({ isVisible: true }).sort({ order: 1, name: 1 });
    const all = { id: 'all', name: 'Barchasi', slug: 'all', templateCount: await Template_1.Template.countDocuments({ isVisible: true }) };
    res.json([all, ...categories]);
}));
// GET /api/tma/templates
router.get('/templates', (0, express_async_handler_1.default)(async (req, res) => {
    const { category, search, page = '1', limit = '20' } = req.query;
    const filter = { isVisible: true };
    if (category && category !== 'all')
        filter.categorySlug = category;
    if (search)
        filter.title = { $regex: search, $options: 'i' };
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(50, parseInt(limit));
    const skip = (pageNum - 1) * limitNum;
    const [templates, total] = await Promise.all([
        Template_1.Template.find(filter).sort({ swapCount: -1, createdAt: -1 }).skip(skip).limit(limitNum),
        Template_1.Template.countDocuments(filter),
    ]);
    const cfg = await AppConfig_1.AppConfig.findOne() || await AppConfig_1.AppConfig.create({});
    const premiumMode = cfg.botMode === 'C';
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
    });
}));
// GET /api/tma/templates/:id
router.get('/templates/:id', (0, express_async_handler_1.default)(async (req, res) => {
    const template = await Template_1.Template.findOne({ _id: req.params.id, isVisible: true });
    if (!template) {
        res.status(404).json({ error: 'Template not found' });
        return;
    }
    const reviews = await Review_1.Review.find({ templateId: template._id }).sort({ createdAt: -1 }).limit(20);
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
    });
}));
// POST /api/tma/swap — start a face swap job
router.post('/swap', (0, express_async_handler_1.default)(async (req, res) => {
    const user = req.user;
    const { templateId, faceCustomizations } = req.body;
    if (!templateId || !faceCustomizations?.length) {
        res.status(400).json({ error: 'templateId and faceCustomizations required' });
        return;
    }
    const template = await Template_1.Template.findById(templateId);
    if (!template) {
        res.status(404).json({ error: 'Template not found' });
        return;
    }
    const cfg = await AppConfig_1.AppConfig.findOne() || await AppConfig_1.AppConfig.create({});
    // Mode A: deduct credit
    if (cfg.botMode === 'A') {
        if (user.credits < cfg.creditPerSwap) {
            res.status(402).json({ error: 'Insufficient credits' });
            return;
        }
        await User_1.User.findByIdAndUpdate(user._id, { $inc: { credits: -cfg.creditPerSwap } });
    }
    // Mode C: check if premium template requires payment
    if (cfg.botMode === 'C' && template.isPremium && !user.isPremium) {
        res.status(402).json({ error: 'Premium template requires upgrade' });
        return;
    }
    const job = await SwapJob_1.SwapJob.create({
        userId: user._id,
        telegramId: user.telegramId,
        templateId: template._id,
        templateTitle: template.title,
        status: 'pending',
        faceCustomizations,
    });
    // Start async processing
    processSwapJob(job._id.toString(), template.imageUrl, faceCustomizations).catch(console.error);
    res.json({ jobId: job._id, status: 'pending' });
}));
// GET /api/tma/swap/:jobId — poll job status
router.get('/swap/:jobId', (0, express_async_handler_1.default)(async (req, res) => {
    const job = await SwapJob_1.SwapJob.findOne({ _id: req.params.jobId, telegramId: req.telegramId });
    if (!job) {
        res.status(404).json({ error: 'Job not found' });
        return;
    }
    res.json({
        jobId: job._id,
        status: job.status,
        progress: job.progress,
        resultImageUrl: job.resultImageUrl,
        errorMessage: job.errorMessage,
        templateTitle: job.templateTitle,
    });
}));
// GET /api/tma/history — user's swap history
router.get('/history', (0, express_async_handler_1.default)(async (req, res) => {
    const jobs = await SwapJob_1.SwapJob.find({ telegramId: req.telegramId, status: 'done' })
        .sort({ createdAt: -1 })
        .limit(50)
        .populate('templateId', 'title thumbnailColor faceCount categorySlug');
    res.json(jobs.map(j => ({
        id: j._id,
        status: j.status,
        resultImageUrl: j.resultImageUrl,
        templateTitle: j.templateTitle,
        template: j.templateId,
        createdAt: j.createdAt,
    })));
}));
// POST /api/tma/reviews — post a review
router.post('/reviews', (0, express_async_handler_1.default)(async (req, res) => {
    const user = req.user;
    const { templateId, rating, comment } = req.body;
    if (!templateId || !rating || !comment) {
        res.status(400).json({ error: 'templateId, rating, and comment required' });
        return;
    }
    const template = await Template_1.Template.findById(templateId);
    if (!template) {
        res.status(404).json({ error: 'Template not found' });
        return;
    }
    const existing = await Review_1.Review.findOne({ templateId, userId: user._id });
    if (existing) {
        res.status(409).json({ error: 'You already reviewed this template' });
        return;
    }
    const review = await Review_1.Review.create({
        templateId,
        userId: user._id,
        telegramId: user.telegramId,
        authorName: user.firstName + (user.lastName ? ` ${user.lastName}` : ''),
        authorInitial: user.firstName[0].toUpperCase(),
        rating: Math.min(5, Math.max(1, Math.round(rating))),
        comment: comment.trim().slice(0, 500),
    });
    // Update template rating
    const allReviews = await Review_1.Review.find({ templateId });
    const avgRating = allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length;
    await Template_1.Template.findByIdAndUpdate(templateId, {
        rating: Math.round(avgRating * 10) / 10,
        reviewCount: allReviews.length,
    });
    res.status(201).json({ id: review._id, authorName: review.authorName, rating: review.rating, comment: review.comment });
}));
// POST /api/tma/upload-face — upload user face photo
router.post('/upload-face', (req, res) => {
    (0, upload_1.uploadFace)(req, res, (err) => {
        if (err) {
            res.status(400).json({ error: err.message });
            return;
        }
        if (!req.file) {
            res.status(400).json({ error: 'No file uploaded' });
            return;
        }
        const baseUrl = `${req.protocol}://${req.get('host')}`;
        const photoUrl = `${baseUrl}/uploads/faces/${req.file.filename}`;
        res.json({ photoUrl });
    });
});
// ─── Background processor ────────────────────────────────────────────────────
async function processSwapJob(jobId, templateImageUrl, faceCustomizations) {
    try {
        await SwapJob_1.SwapJob.findByIdAndUpdate(jobId, { status: 'processing', progress: 10 });
        const faces = faceCustomizations
            .sort((a, b) => a.faceIndex - b.faceIndex)
            .map(f => ({ sourceImageUrl: f.photoUrl }));
        await SwapJob_1.SwapJob.findByIdAndUpdate(jobId, { progress: 30 });
        const result = await (0, falAI_1.swapMultipleFaces)(templateImageUrl, faces);
        await SwapJob_1.SwapJob.findByIdAndUpdate(jobId, {
            status: 'done',
            progress: 100,
            resultImageUrl: result.imageUrl,
            falRequestId: result.requestId,
            completedAt: new Date(),
        });
        // Increment user swap count and template swap count
        const job = await SwapJob_1.SwapJob.findById(jobId);
        if (job) {
            await User_1.User.findByIdAndUpdate(job.userId, { $inc: { totalSwaps: 1 } });
            await Template_1.Template.findByIdAndUpdate(job.templateId, { $inc: { swapCount: 1 } });
        }
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        await SwapJob_1.SwapJob.findByIdAndUpdate(jobId, {
            status: 'error',
            errorMessage: message,
        });
        console.error('[SwapJob] Error:', message);
    }
}
exports.default = router;
//# sourceMappingURL=tma.js.map