import multer from 'multer';
import sanitize from 'sanitize-filename';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

const UPLOAD_TMP_DIR = process.env.UPLOAD_TMP_DIR || '/tmp/vybe-uploads';
if (!fs.existsSync(UPLOAD_TMP_DIR)) {
  fs.mkdirSync(UPLOAD_TMP_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_TMP_DIR);
  },
  filename: (_req, file, cb) => {
    const uniqueName = `${crypto.randomBytes(16).toString('hex')}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const preliminaryFilter = (req, file, cb) => {
  const original = typeof file.originalname === 'string' ? file.originalname : '';
  const sanitized = sanitize(original).toLowerCase();
  file.originalname = sanitized;
  const doubleExt = /\.[^.]+\.[^.]+$/.test(sanitized);
  if (doubleExt) {
    cb(new AppError('Double extension not allowed', 400, ErrorCodes.VALIDATION_ERROR), false);
    return;
  }
  const allowed = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/quicktime',
  ]);
  if (!allowed.has(file.mimetype)) {
    cb(
      new AppError(`File type not allowed: ${file.mimetype}`, 400, ErrorCodes.VALIDATION_ERROR),
      false,
    );
    return;
  }
  cb(null, true);
};

const baseMulter = multer({
  storage,
  fileFilter: preliminaryFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

export const upload = {
  single(fieldName) {
    const m = baseMulter.single(fieldName);
    return (req, res, next) => {
      m(req, res, async (err) => {
        if (err) return next(err);
        try {
          next();
        } catch (e) {
          next(e);
        }
      });
    };
  },
  fields(fieldDefs) {
    const m = baseMulter.fields(fieldDefs);
    return (req, res, next) => {
      m(req, res, async (err) => {
        if (err) return next(err);
        try {
          next();
        } catch (e) {
          next(e);
        }
      });
    };
  },
};
