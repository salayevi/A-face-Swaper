"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const mongoose_1 = __importDefault(require("mongoose"));
const app_1 = __importDefault(require("./app"));
const bot_1 = require("./bot");
const config_1 = require("./config");
async function main() {
    // Connect to MongoDB
    console.log('[DB] Connecting to MongoDB...');
    await mongoose_1.default.connect(config_1.config.mongoUri);
    console.log('[DB] Connected to MongoDB');
    // Start Telegram bot
    const bot = (0, bot_1.createBot)();
    if (config_1.config.webhookUrl) {
        // Webhook mode (production)
        const webhookPath = `/webhook/${config_1.config.botToken}`;
        await bot.api.setWebhook(`${config_1.config.webhookUrl}${webhookPath}`);
        app_1.default.post(webhookPath, (req, res) => {
            bot.handleUpdate(req.body).then(() => res.sendStatus(200)).catch(() => res.sendStatus(200));
        });
        console.log('[Bot] Webhook mode:', `${config_1.config.webhookUrl}${webhookPath}`);
    }
    else {
        // Long polling mode (development)
        bot.start({
            onStart: (info) => console.log(`[Bot] @${info.username} started (long polling)`),
        });
    }
    // Start HTTP server
    const mode = config_1.config.webhookUrl ? 'webhook' : 'long polling';
    app_1.default.listen(config_1.config.port, () => {
        console.log(`[Server] Running on port ${config_1.config.port} | env: ${config_1.config.nodeEnv}`);
        console.log(`[Server] Bot mode: ${mode}`);
        console.log(`[Server] TMA URL: ${config_1.config.tmaUrl}`);
        console.log(`[Server] Dashboard URL: ${config_1.config.dashboardUrl}`);
    });
}
main().catch((err) => {
    console.error('[Fatal]', err);
    process.exit(1);
});
//# sourceMappingURL=server.js.map