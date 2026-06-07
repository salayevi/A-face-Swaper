import { Bot, InlineKeyboard } from 'grammy'
import { config } from '../config'
import { User } from '../models/User'

const isTmaHttps = config.tmaUrl.startsWith('https://')

export function createBot() {
  const bot = new Bot(config.botToken)

  // Global error handler — prevents bot from stopping on any error
  bot.catch((err) => {
    console.error('[Bot] Error in update handler:', err.message)
  })

  // /start command
  bot.command('start', async (ctx) => {
    const tgUser = ctx.from
    if (!tgUser) return

    await User.findOneAndUpdate(
      { telegramId: tgUser.id },
      {
        $set: {
          firstName: tgUser.first_name,
          lastName: tgUser.last_name,
          username: tgUser.username,
          languageCode: tgUser.language_code || 'uz',
          lastSeen: new Date(),
        },
        $setOnInsert: { credits: 5 },
      },
      { upsert: true, new: true }
    )

    if (!isTmaHttps) {
      // Dev mode: TMA URL is not HTTPS, show text-only message
      await ctx.reply(
        `Assalomu alaykum, ${tgUser.first_name}! 👋\n\n` +
        `*AI Face Swaper* botiga xush kelibsiz!\n\n` +
        `⚠️ *Dev rejimi:* TMA URL hali HTTPS emas\\.\n` +
        `Ishlab chiqish uchun TMA ni brauzerda oching: \`${config.tmaUrl}\`\n\n` +
        `Production uchun ngrok yoki server URL ni \\.env ga sozlang\\.`,
        { parse_mode: 'MarkdownV2' }
      )
      return
    }

    const keyboard = new InlineKeyboard().webApp(
      '✦ Face Swaper ni ochish',
      config.tmaUrl
    )

    await ctx.reply(
      `Assalomu alaykum, ${tgUser.first_name}\\! 👋\n\n` +
      `*AI Face Swaper* botiga xush kelibsiz\\!\n\n` +
      `🎭 Har qanday shablonga yuzingizni almashtiring\n` +
      `⚡ Tez va sifatli natija\n` +
      `🖼 Yuzlarni sozlash imkoniyati\n\n` +
      `Pastdagi tugmani bosib ilovani oching:`,
      {
        parse_mode: 'MarkdownV2',
        reply_markup: keyboard,
      }
    )
  })

  // /help command
  bot.command('help', async (ctx) => {
    await ctx.reply(
      `*Yordam*\n\n` +
      `/start — Botni ishga tushirish\n` +
      `/help — Yordam\n\n` +
      `Savollar bo\\'lsa admin bilan bog\\'laning\\.`,
      { parse_mode: 'MarkdownV2' }
    )
  })

  // Handle unknown messages
  bot.on('message', async (ctx) => {
    if (!isTmaHttps) {
      await ctx.reply('Dev rejimida ishlayapman. /start ni bosing.')
      return
    }
    const keyboard = new InlineKeyboard().webApp('✦ Ilovani ochish', config.tmaUrl)
    await ctx.reply('Ilovani ochish uchun tugmani bosing:', { reply_markup: keyboard })
  })

  return bot
}
