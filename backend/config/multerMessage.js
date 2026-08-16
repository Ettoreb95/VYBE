import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';

const FIVE_GB = 5 * 1024 * 1024 * 1024;
const MAX_SIZE_BYTES = Number.parseInt(process.env.MESSAGE_UPLOAD_MAX_BYTES || String(FIVE_GB), 10);

const UPLOAD_TMP_DIR = process.env.UPLOAD_TMP_DIR || '/tmp/vybe-uploads';
if (!fs.existsSync(UPLOAD_TMP_DIR)) {
  fs.mkdirSync(UPLOAD_TMP_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_TMP_DIR);
  },
  filename: (_req, file, cb) => {
    const unique = `${crypto.randomBytes(16).toString('hex')}${path.extname(file.originalname)}`;
    cb(null, unique);
  },
});

const baseUpload = multer({
  storage,
  limits: { fileSize: MAX_SIZE_BYTES, files: 10 },
});

export const uploadMessageFiles = (req, _res, next) => {
  if (!req.is('multipart/form-data')) return next();
  const handler = baseUpload.fields([
    { name: 'files', maxCount: 10 },
    { name: 'file', maxCount: 1 },
  ]);
  handler(req, _res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError('File troppo grande (max 5GB)', 400, ErrorCodes.VALIDATION_ERROR));
    }
    return next(new AppError(err.message || 'Upload fallito', 400, ErrorCodes.VALIDATION_ERROR));
  });
};

export const uploadEncryptedMessageFile = (req, _res, next) => {
  if (!req.is('multipart/form-data')) return next();
  const handler = baseUpload.single('encryptedFile');
  handler(req, _res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError('File troppo grande (max 5GB)', 400, ErrorCodes.VALIDATION_ERROR));
    }
    return next(new AppError(err.message || 'Upload fallito', 400, ErrorCodes.VALIDATION_ERROR));
  });
};
