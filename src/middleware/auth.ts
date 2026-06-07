import { Request, Response, NextFunction } from 'express'
import crypto from 'crypto'
import { config } from '../config'
import { User, IUser } from '../models/User'

export interface AuthRequest extends Request {
  user?: IUser
  telegramId?: number
  isAdmin?: boolean
}

// Telegram WebApp initData validation (HMAC-SHA256)
export function verifyTelegramInitData(initData: string): Record<string, string> | null {
  try {
    const params = new URLSearchParams(initData)
    const hash = params.get('hash')
    if (!hash) return null

    params.delete('hash')
    const entries = Array.from(params.entries()).sort(([a], [b]) => a.localeCompare(b))
    const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n')

    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(config.botToken).digest()
    const computedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex')

    if (computedHash !== hash) return null

    const result: Record<string, string> = {}
    params.forEach((v, k) => { result[k] = v })
    result.hash = hash
    return result
  } catch {
    return null
  }
}

// TMA auth: verifies Telegram initData, loads/creates user
export async function tmaAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const initData = req.headers['x-telegram-init-data'] as string | undefined

  // dev mode: allow bypass with x-telegram-id header
  if (config.nodeEnv === 'development' && !initData) {
    const devId = req.headers['x-telegram-id'] as string | undefined
    if (devId) {
      const telegramId = parseInt(devId)
      let user = await User.findOne({ telegramId })
      if (!user) {
        user = await User.create({ telegramId, firstName: 'DevUser', credits: 100 })
      }
      req.user = user
      req.telegramId = telegramId
      next()
      return
    }
  }

  if (!initData) {
    res.status(401).json({ error: 'Unauthorized: missing initData' })
    return
  }

  const parsed = verifyTelegramInitData(initData)
  if (!parsed) {
    res.status(401).json({ error: 'Unauthorized: invalid initData' })
    return
  }

  let tgUser: { id: number; first_name?: string; last_name?: string; username?: string; language_code?: string; is_premium?: boolean }
  try {
    tgUser = JSON.parse(parsed['user'] || '{}')
  } catch {
    res.status(401).json({ error: 'Unauthorized: malformed user data' })
    return
  }

  if (!tgUser.id) {
    res.status(401).json({ error: 'Unauthorized: no user id' })
    return
  }

  const user = await User.findOneAndUpdate(
    { telegramId: tgUser.id },
    {
      $set: {
        firstName: tgUser.first_name || 'User',
        lastName: tgUser.last_name,
        username: tgUser.username,
        languageCode: tgUser.language_code || 'uz',
        isPremium: tgUser.is_premium || false,
        lastSeen: new Date(),
      },
      $setOnInsert: { credits: 5 },
    },
    { upsert: true, new: true }
  )

  req.user = user
  req.telegramId = tgUser.id
  next()
}

// Admin auth: Bearer token check
export function adminAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization
  const token = authHeader?.replace('Bearer ', '')

  if (!token || token !== config.adminToken) {
    res.status(401).json({ error: 'Unauthorized: invalid admin token' })
    return
  }

  req.isAdmin = true
  next()
}
