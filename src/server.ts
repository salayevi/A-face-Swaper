import 'dotenv/config'
import mongoose from 'mongoose'
import app from './app'
import { createBot } from './bot'
import { config } from './config'

async function main() {
  // Connect to MongoDB
  console.log('[DB] Connecting to MongoDB...')
  await mongoose.connect(config.mongoUri)
  console.log('[DB] Connected to MongoDB')

  // Start Telegram bot
  const bot = createBot()

  if (config.webhookUrl) {
    // Webhook mode (production)
    const webhookPath = `/webhook/${config.botToken}`
    await bot.api.setWebhook(`${config.webhookUrl}${webhookPath}`)
    app.post(webhookPath, (req, res) => {
      bot.handleUpdate(req.body).then(() => res.sendStatus(200)).catch(() => res.sendStatus(200))
    })
    console.log('[Bot] Webhook mode:', `${config.webhookUrl}${webhookPath}`)
  } else {
    // Long polling mode (development)
    bot.start({
      onStart: (info) => console.log(`[Bot] @${info.username} started (long polling)`),
    })
  }

  // Start HTTP server
  const mode = config.webhookUrl ? 'webhook' : 'long polling'
  app.listen(config.port, () => {
    console.log(`[Server] Running on port ${config.port} | env: ${config.nodeEnv}`)
    console.log(`[Server] Bot mode: ${mode}`)
    console.log(`[Server] TMA URL: ${config.tmaUrl}`)
    console.log(`[Server] Dashboard URL: ${config.dashboardUrl}`)
  })
}

main().catch((err) => {
  console.error('[Fatal]', err)
  process.exit(1)
})
