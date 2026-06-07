"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppConfig = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const AIProviderSchema = new mongoose_1.Schema({
    id: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },
    enabled: { type: Boolean, default: false },
    apiKey: { type: String, default: '' },
    icon: { type: String, default: '🤖' },
});
const AppConfigSchema = new mongoose_1.Schema({
    botMode: { type: String, enum: ['A', 'B', 'C'], default: 'C' },
    creditPerSwap: { type: Number, default: 1 },
    creditPackagePrice: { type: Number, default: 9.99 },
    premiumTemplatePrice: { type: Number, default: 2.99 },
    aiProviders: {
        type: [AIProviderSchema],
        default: [
            { id: 'fal', name: 'FAL AI', description: "Asosiy yuz almashtirish modeli", enabled: true, apiKey: '', icon: '🤖' },
            { id: 'kling', name: 'Kling AI', description: 'Tezkor qayta ishlash', enabled: false, apiKey: '', icon: '⚡' },
        ],
    },
}, { timestamps: true });
exports.AppConfig = mongoose_1.default.model('AppConfig', AppConfigSchema);
//# sourceMappingURL=AppConfig.js.map