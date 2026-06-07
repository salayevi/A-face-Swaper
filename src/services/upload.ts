import multer from 'multer'
import path from 'path'
import fs from 'fs'
import { v4 as uuidv4 } from 'uuid'
import { config } from '../config'

const uploadsDir = path.join(process.cwd(), config.uploadDir)
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true })
}

const templateDir = path.join(uploadsDir, 'templates')
const facesDir = path.join(uploadsDir, 'faces')
const resultsDir = path.join(uploadsDir, 'results')

for (const dir of [templateDir, facesDir, resultsDir]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

function createStorage(subDir: string) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, path.join(uploadsDir, subDir))
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase()
      cb(null, `${uuidv4()}${ext}`)
    },
  })
}

const imageFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  const allowed = ['.jpg', '.jpeg', '.png', '.webp']
  const ext = path.extname(file.originalname).toLowerCase()
  if (allowed.includes(ext)) {
    cb(null, true)
  } else {
    cb(new Error('Only image files are allowed'))
  }
}

export const uploadTemplate = multer({
  storage: createStorage('templates'),
  fileFilter: imageFilter,
  limits: { fileSize: config.maxFileSize },
}).single('image')

export const uploadFace = multer({
  storage: createStorage('faces'),
  fileFilter: imageFilter,
  limits: { fileSize: config.maxFileSize },
}).single('photo')

export function getFileUrl(subDir: string, filename: string, baseUrl: string): string {
  return `${baseUrl}/uploads/${subDir}/${filename}`
}

export function deleteFile(filePath: string): void {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath)
  }
}
