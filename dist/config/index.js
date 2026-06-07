"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
exports.config = {
    port: parseInt(process.env.PORT || '4000'),
    nodeEnv: process.env.NODE_ENV || 'development',
    mongoUri: process.env.MONGODB_URI || '',
    botToken: process.env.BOT_TOKEN || '',
    falApiKey: process.env.FAL_API_KEY || '',
    jwtSecret: process.env.JWT_SECRET || 'fallback_secret',
    adminToken: process.env.ADMIN_TOKEN || 'admin',
    tmaUrl: process.env.TMA_URL || 'http://localhost:3000',
    dashboardUrl: process.env.DASHBOARD_URL || 'http://localhost:3001',
    webhookUrl: process.env.WEBHOOK_URL || '',
    uploadDir: process.env.UPLOAD_DIR || 'uploads',
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'),
};
//# sourceMappingURL=index.js.map