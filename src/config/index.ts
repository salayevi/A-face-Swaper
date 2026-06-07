import dotenv from 'dotenv'
dotenv.config()

export const config = {
  port: parseInt(process.env.PORT || '4000'),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || '',
  botToken: process.env.BOT_TOKEN || '',
  falApiKey: process.env.FAL_API_KEY || '',
  klingAccessKey: process.env.KLING_ACCESS_KEY || '',
  klingSecretKey: process.env.KLING_SECRET_KEY || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  jwtSecret: process.env.JWT_SECRET || 'fallback_secret',
  adminToken: process.env.ADMIN_TOKEN || 'admin',
  backendPublicUrl: process.env.BACKEND_PUBLIC_URL || '',
  tmaUrl: process.env.TMA_URL || 'http://localhost:3000',
  dashboardUrl: process.env.DASHBOARD_URL || 'http://localhost:3001',
  webhookUrl: process.env.WEBHOOK_URL || '',
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'),
}
