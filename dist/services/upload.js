"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadFace = exports.uploadTemplate = void 0;
exports.getFileUrl = getFileUrl;
exports.deleteFile = deleteFile;
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const uuid_1 = require("uuid");
const config_1 = require("../config");
const uploadsDir = path_1.default.join(process.cwd(), config_1.config.uploadDir);
if (!fs_1.default.existsSync(uploadsDir)) {
    fs_1.default.mkdirSync(uploadsDir, { recursive: true });
}
const templateDir = path_1.default.join(uploadsDir, 'templates');
const facesDir = path_1.default.join(uploadsDir, 'faces');
const resultsDir = path_1.default.join(uploadsDir, 'results');
for (const dir of [templateDir, facesDir, resultsDir]) {
    if (!fs_1.default.existsSync(dir))
        fs_1.default.mkdirSync(dir, { recursive: true });
}
function createStorage(subDir) {
    return multer_1.default.diskStorage({
        destination: (_req, _file, cb) => {
            cb(null, path_1.default.join(uploadsDir, subDir));
        },
        filename: (_req, file, cb) => {
            const ext = path_1.default.extname(file.originalname).toLowerCase();
            cb(null, `${(0, uuid_1.v4)()}${ext}`);
        },
    });
}
const imageFilter = (_req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path_1.default.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
        cb(null, true);
    }
    else {
        cb(new Error('Only image files are allowed'));
    }
};
exports.uploadTemplate = (0, multer_1.default)({
    storage: createStorage('templates'),
    fileFilter: imageFilter,
    limits: { fileSize: config_1.config.maxFileSize },
}).single('image');
exports.uploadFace = (0, multer_1.default)({
    storage: createStorage('faces'),
    fileFilter: imageFilter,
    limits: { fileSize: config_1.config.maxFileSize },
}).single('photo');
function getFileUrl(subDir, filename, baseUrl) {
    return `${baseUrl}/uploads/${subDir}/${filename}`;
}
function deleteFile(filePath) {
    if (fs_1.default.existsSync(filePath)) {
        fs_1.default.unlinkSync(filePath);
    }
}
//# sourceMappingURL=upload.js.map