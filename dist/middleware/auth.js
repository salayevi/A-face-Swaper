"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyTelegramInitData = verifyTelegramInitData;
exports.tmaAuth = tmaAuth;
exports.adminAuth = adminAuth;
const crypto_1 = __importDefault(require("crypto"));
const config_1 = require("../config");
const User_1 = require("../models/User");
// Telegram WebApp initData validation (HMAC-SHA256)
function verifyTelegramInitData(initData) {
    try {
        const params = new URLSearchParams(initData);
        const hash = params.get('hash');
        if (!hash)
            return null;
        params.delete('hash');
        const entries = Array.from(params.entries()).sort(([a], [b]) => a.localeCompare(b));
        const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n');
        const secretKey = crypto_1.default.createHmac('sha256', 'WebAppData').update(config_1.config.botToken).digest();
        const computedHash = crypto_1.default.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
        if (computedHash !== hash)
            return null;
        const result = {};
        params.forEach((v, k) => { result[k] = v; });
        result.hash = hash;
        return result;
    }
    catch {
        return null;
    }
}
// TMA auth: verifies Telegram initData, loads/creates user
async function tmaAuth(req, res, next) {
    const initData = req.headers['x-telegram-init-data'];
    // dev mode: allow bypass with x-telegram-id header
    if (config_1.config.nodeEnv === 'development' && !initData) {
        const devId = req.headers['x-telegram-id'];
        if (devId) {
            const telegramId = parseInt(devId);
            let user = await User_1.User.findOne({ telegramId });
            if (!user) {
                user = await User_1.User.create({ telegramId, firstName: 'DevUser', credits: 100 });
            }
            req.user = user;
            req.telegramId = telegramId;
            next();
            return;
        }
    }
    if (!initData) {
        res.status(401).json({ error: 'Unauthorized: missing initData' });
        return;
    }
    const parsed = verifyTelegramInitData(initData);
    if (!parsed) {
        res.status(401).json({ error: 'Unauthorized: invalid initData' });
        return;
    }
    let tgUser;
    try {
        tgUser = JSON.parse(parsed['user'] || '{}');
    }
    catch {
        res.status(401).json({ error: 'Unauthorized: malformed user data' });
        return;
    }
    if (!tgUser.id) {
        res.status(401).json({ error: 'Unauthorized: no user id' });
        return;
    }
    const user = await User_1.User.findOneAndUpdate({ telegramId: tgUser.id }, {
        $set: {
            firstName: tgUser.first_name || 'User',
            lastName: tgUser.last_name,
            username: tgUser.username,
            languageCode: tgUser.language_code || 'uz',
            isPremium: tgUser.is_premium || false,
            lastSeen: new Date(),
        },
        $setOnInsert: { credits: 5 },
    }, { upsert: true, new: true });
    req.user = user;
    req.telegramId = tgUser.id;
    next();
}
// Admin auth: Bearer token check
function adminAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.replace('Bearer ', '');
    if (!token || token !== config_1.config.adminToken) {
        res.status(401).json({ error: 'Unauthorized: invalid admin token' });
        return;
    }
    req.isAdmin = true;
    next();
}
//# sourceMappingURL=auth.js.map