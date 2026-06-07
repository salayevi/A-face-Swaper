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
exports.Template = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const TemplateSchema = new mongoose_1.Schema({
    title: { type: String, required: true },
    categoryId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Category', required: true },
    categorySlug: { type: String, required: true, index: true },
    imageUrl: { type: String, required: true },
    thumbnailColor: { type: String, default: '#6366F1' },
    faceCount: { type: Number, required: true, min: 1, max: 10 },
    isPremium: { type: Boolean, default: false },
    hairColorOptions: {
        type: [String],
        default: ['#1a1a1a', '#4a3728', '#c8a96e', '#d4a017', '#e63946', '#808080'],
    },
    eyeColorOptions: {
        type: [String],
        default: ['#4a3728', '#1e90ff', '#228b22', '#c8a96e', '#9b59b6', '#20b2aa'],
    },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    swapCount: { type: Number, default: 0 },
    isVisible: { type: Boolean, default: true },
}, { timestamps: true });
exports.Template = mongoose_1.default.model('Template', TemplateSchema);
//# sourceMappingURL=Template.js.map