import express from 'express'
import cors from 'cors'
import path from 'path'
import { config } from './config'
import tmaRoutes from './routes/tma'
import adminRoutes from './routes/admin'

const app = express()

app.use(cors({
  origin: [config.tmaUrl, config.dashboardUrl],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-telegram-init-data', 'x-telegram-id'],
  credentials: true,
}))

app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// Serve uploaded files
app.use('/uploads', express.static(path.join(process.cwd(), config.uploadDir)))

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', env: config.nodeEnv, time: new Date().toISOString() })
})

// API routes
app.use('/api/tma', tmaRoutes)
app.use('/api/admin', adminRoutes)

// 404
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Error]', err.message)
  res.status(500).json({ error: err.message || 'Internal server error' })
})

export default app
