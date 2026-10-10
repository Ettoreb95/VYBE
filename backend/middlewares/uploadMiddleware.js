import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary-v2';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import { cloudinary } from '../config/cloudinary.js';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
const VIDEO_MAX_BYTES = 100 * 1024 * 1024;

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VIDEO_MIME_TYPES = new Set(['video/mp4', 'video/quicktime', 'video/webm']);
const IS_TEST = process.env.NODE_ENV === 'test';
const UPLOAD_TMP_DIR = process.env.UPLOAD_TMP_DIR || '/tmp/vybe-uploads';
if (IS_TEST && !fs.existsSync(UPLOAD_TMP_DIR)) {
  fs.mkdirSync(UPLOAD_TMP_DIR, { recursive: true });
}

function multerErrorToAppError(err) {
  if (!err) return null;
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return new AppError('File too large', 400, ErrorCodes.VALIDATION_ERROR);
  }
  return new AppError(err.message || 'Invalid upload', 400, ErrorCodes.VALIDATION_ERROR);
}

function normalizeUploadedFiles(req) {
  const list = [];
  if (req?.file) list.push(req.file);
  if (req?.files && typeof req.files === 'object') {
    for (const v of Object.values(req.files)) {
      if (Array.isArray(v)) list.push(...v);
    }
  }
  return list;
}

async function cleanupCloudinaryFiles(files) {
  if (IS_TEST) return;
  const tasks = [];
  for (const f of files) {
    const publicId = f?.filename || null;
    if (!publicId) continue;
    const resource_type = VIDEO_MIME_TYPES.has(f?.mimetype) ? 'video' : 'image';
    tasks.push(cloudinary.uploader.destroy(publicId, { resource_type }).catch(() => {}));
  }
  await Promise.all(tasks);
}

function validatePostMediaFiles(req) {
  const files = normalizeUploadedFiles(req);
  const invalid = [];
  for (const f of files) {
    const size = Number(f?.size || 0);
    if (IS_TEST) continue;
    if (IMAGE_MIME_TYPES.has(f?.mimetype) && size > IMAGE_MAX_BYTES) invalid.push(f);
    if (VIDEO_MIME_TYPES.has(f?.mimetype) && size > VIDEO_MAX_BYTES) invalid.push(f);
  }
  return invalid;
}

function wrapMulter(m, postValidate) {
  return {
    single(fieldName) {
      const handler = m.single(fieldName);
      return (req, res, next) => {
        handler(req, res, async (err) => {
          const mapped = multerErrorToAppError(err);
          if (mapped) return next(mapped);
          if (typeof postValidate === 'function') {
            const invalid = postValidate(req);
            if (Array.isArray(invalid) && invalid.length > 0) {
              await cleanupCloudinaryFiles(invalid);
              return next(new AppError('File too large', 400, ErrorCodes.VALIDATION_ERROR));
            }
          }
          next();
        });
      };
    },
    fields(fieldDefs) {
      const handler = m.fields(fieldDefs);
      return (req, res, next) => {
        handler(req, res, async (err) => {
          const mapped = multerErrorToAppError(err);
          if (mapped) return next(mapped);
          if (typeof postValidate === 'function') {
            const invalid = postValidate(req);
            if (Array.isArray(invalid) && invalid.length > 0) {
              await cleanupCloudinaryFiles(invalid);
              return next(new AppError('File too large', 400, ErrorCodes.VALIDATION_ERROR));
            }
          }
          next();
        });
      };
    },
  };
}

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_TMP_DIR);
  },
  filename: (_req, file, cb) => {
    const original = typeof file.originalname === 'string' ? file.originalname : 'upload';
    const ext = path.extname(original) || '';
    cb(null, `${crypto.randomBytes(16).toString('hex')}${ext}`);
  },
});

const imageStorage = IS_TEST
  ? diskStorage
  : new CloudinaryStorage({
      cloudinary,
      params: {
        folder: 'posts/images',
        allowed_formats: ['jpg', 'png', 'webp'],
        transformation: [{ width: 1080, quality: 'auto', fetch_format: 'auto' }],
      },
    });

const avatarStorage = IS_TEST
  ? diskStorage
  : new CloudinaryStorage({
      cloudinary,
      params: {
        folder: 'users/avatars',
        allowed_formats: ['jpg', 'png', 'webp'],
        transformation: [{ width: 300, height: 300, crop: 'fill', gravity: 'face' }],
      },
    });

const videoStorage = IS_TEST
  ? diskStorage
  : new CloudinaryStorage({
      cloudinary,
      params: {
        folder: 'posts/videos',
        allowed_formats: ['mp4', 'mov', 'webm'],
        resource_type: 'video',
      },
    });

const postMediaStorage = IS_TEST
  ? diskStorage
  : new CloudinaryStorage({
      cloudinary,
      params: async (_req, file) => {
        if (VIDEO_MIME_TYPES.has(file.mimetype)) {
          return {
            folder: 'posts/videos',
            allowed_formats: ['mp4', 'mov', 'webm'],
            resource_type: 'video',
          };
        }
        return {
          folder: 'posts/images',
          allowed_formats: ['jpg', 'png', 'webp'],
          transformation: [{ width: 1080, quality: 'auto', fetch_format: 'auto' }],
        };
      },
    });

const baseUploadImage = multer({
  storage: imageStorage,
  limits: { fileSize: IMAGE_MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(new AppError('Invalid image type', 400, ErrorCodes.VALIDATION_ERROR), false);
      return;
    }
    cb(null, true);
  },
});

const baseUploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: IMAGE_MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(new AppError('Invalid image type', 400, ErrorCodes.VALIDATION_ERROR), false);
      return;
    }
    cb(null, true);
  },
});

const baseUploadVideo = multer({
  storage: videoStorage,
  limits: { fileSize: VIDEO_MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!VIDEO_MIME_TYPES.has(file.mimetype)) {
      cb(new AppError('Invalid video type', 400, ErrorCodes.VALIDATION_ERROR), false);
      return;
    }
    cb(null, true);
  },
});

const baseUploadPostMedia = multer({
  storage: postMediaStorage,
  limits: { fileSize: VIDEO_MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    if (IMAGE_MIME_TYPES.has(file.mimetype) || VIDEO_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new AppError('Invalid media type', 400, ErrorCodes.VALIDATION_ERROR), false);
  },
});

export const uploadImage = wrapMulter(baseUploadImage);
export const uploadAvatar = wrapMulter(baseUploadAvatar);
export const uploadVideo = wrapMulter(baseUploadVideo);
export const uploadPostMedia = wrapMulter(baseUploadPostMedia, validatePostMediaFiles);
