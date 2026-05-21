import multer from 'multer';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import logger from '../utils/logger.js';
import { detectMimeType } from '../utils/detectMimeType.js';

const DEFAULT_MAX_IMAGE_SIZE_MB = 10;
const DEFAULT_MAX_VIDEO_SIZE_MB = 100;
const VIRUS_SCAN_STUB_THRESHOLD_BYTES = 5 * 1024 * 1024;

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VIDEO_MIME_TYPES = new Set(['video/mp4', 'video/webm']);

function mbToBytes(mb) {
  const n = Number(mb);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n * 1024 * 1024);
}

const MAX_IMAGE_BYTES =
  mbToBytes(process.env.MAX_IMAGE_SIZE_MB) ?? DEFAULT_MAX_IMAGE_SIZE_MB * 1024 * 1024;
const MAX_VIDEO_BYTES =
  mbToBytes(process.env.MAX_VIDEO_SIZE_MB) ?? DEFAULT_MAX_VIDEO_SIZE_MB * 1024 * 1024;

function fileFilter(_req, file, cb) {
  const type = String(file?.mimetype || '');
  if (IMAGE_MIME_TYPES.has(type) || VIDEO_MIME_TYPES.has(type)) return cb(null, true);
  return cb(new AppError('Invalid media type', 400, ErrorCodes.VALIDATION_ERROR), false);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_BYTES },
  fileFilter,
});

function validateMagicBytes({ kind }) {
  return (req, _res, next) => {
    const file = req.file;
    if (!file?.buffer) {
      return next(new AppError('File is required', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const detected = detectMimeType(file.buffer);
    if (!detected) {
      return next(new AppError('Unknown file type', 400, ErrorCodes.VALIDATION_ERROR));
    }

    if (kind === 'image' && !IMAGE_MIME_TYPES.has(detected)) {
      return next(new AppError('Invalid image type', 400, ErrorCodes.VALIDATION_ERROR));
    }
    if (kind === 'video' && !VIDEO_MIME_TYPES.has(detected)) {
      return next(new AppError('Invalid video type', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const size = Number(file.size || 0);
    if (kind === 'image' && size > MAX_IMAGE_BYTES) {
      return next(new AppError('Image too large', 400, ErrorCodes.VALIDATION_ERROR));
    }
    if (kind === 'video' && size > MAX_VIDEO_BYTES) {
      return next(new AppError('Video too large', 400, ErrorCodes.VALIDATION_ERROR));
    }

    if (size > VIRUS_SCAN_STUB_THRESHOLD_BYTES) {
      logger.warn('Virus scan not configured; large upload accepted without scan', {
        sizeBytes: size,
        mime: detected,
        originalName: file.originalname,
      });
    }

    req.file.detectedMimeType = detected;
    next();
  };
}

function wrapSingle(fieldName, postValidate) {
  const handler = upload.single(fieldName);
  return (req, res, next) => {
    handler(req, res, (err) => {
      if (err?.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError('File too large', 400, ErrorCodes.VALIDATION_ERROR));
      }
      if (err) {
        return next(
          new AppError(err.message || 'Invalid upload', 400, ErrorCodes.VALIDATION_ERROR),
        );
      }
      if (typeof postValidate === 'function') return postValidate(req, res, next);
      next();
    });
  };
}

export const uploadImage = [wrapSingle('file', validateMagicBytes({ kind: 'image' }))];
export const uploadVideo = [wrapSingle('file', validateMagicBytes({ kind: 'video' }))];
