import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import sanitize from 'sanitize-filename';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';

const DEFAULT_MAX_BYTES = 50 * 1024 * 1024; // 50MB per allegato di messaggio
const MAX_SIZE_BYTES = (() => {
  const parsed = Number.parseInt(process.env.MESSAGE_UPLOAD_MAX_BYTES || '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_BYTES;
})();

const MAX_FILES = 10;
const MAX_FILENAME_LENGTH = 120;

const UPLOAD_TMP_DIR = process.env.UPLOAD_TMP_DIR || '/tmp/vybe-uploads';
if (!fs.existsSync(UPLOAD_TMP_DIR)) {
  fs.mkdirSync(UPLOAD_TMP_DIR, { recursive: true });
}

// Whitelist MIME per allegati in chiaro. Il blob E2E cifrato è opaco:
// viene accettato solo come octet-stream e non deve matchare questa lista.
const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/webm',
  'application/pdf',
  'text/plain',
  'application/zip',
]);

const ENCRYPTED_BLOB_MIME_TYPES = new Set(['application/octet-stream']);

/**
 * Estrae un'estensione sicura dal nome originale: solo [a-z0-9] e lunghezza
 * limitata. Qualsiasi cosa strana viene scartata (nessuna estensione).
 */
const safeExtension = (originalname) => {
  const ext = path.extname(String(originalname || '')).toLowerCase();
  if (!/^\.[a-z0-9]{1,8}$/.test(ext)) return '';
  return ext;
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_TMP_DIR);
  },
  filename: (_req, file, cb) => {
    const original = typeof file.originalname === 'string' ? file.originalname : '';
    const sanitized = sanitize(original).slice(0, MAX_FILENAME_LENGTH);
    // Il nome salvato è sempre random: quello utente non tocca mai il filesystem.
    file.originalname = sanitized;
    cb(null, `${crypto.randomBytes(16).toString('hex')}${safeExtension(sanitized)}`);
  },
});

const rejectDoubleExtension = (originalname) => /\.[^.]+\.[^.]+$/.test(originalname);

const makeFileFilter = (allowedTypes) => (_req, file, cb) => {
  const original = typeof file.originalname === 'string' ? file.originalname : '';
  const sanitized = sanitize(original).toLowerCase();
  file.originalname = sanitized;

  if (rejectDoubleExtension(sanitized)) {
    cb(new AppError('Double extension not allowed', 400, ErrorCodes.VALIDATION_ERROR), false);
    return;
  }

  const type = String(file?.mimetype || '');
  if (!allowedTypes.has(type)) {
    cb(new AppError(`File type not allowed: ${type}`, 400, ErrorCodes.VALIDATION_ERROR), false);
    return;
  }

  cb(null, true);
};

const baseUpload = multer({
  storage,
  fileFilter: makeFileFilter(ALLOWED_ATTACHMENT_MIME_TYPES),
  limits: { fileSize: MAX_SIZE_BYTES, files: MAX_FILES },
});

const encryptedUpload = multer({
  storage,
  fileFilter: makeFileFilter(ENCRYPTED_BLOB_MIME_TYPES),
  limits: { fileSize: MAX_SIZE_BYTES, files: 1 },
});

const wrap = (handler) => (req, _res, next) => {
  if (!req.is('multipart/form-data')) return next();
  handler(req, _res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError('File troppo grande', 400, ErrorCodes.VALIDATION_ERROR));
    }
    return next(new AppError(err.message || 'Upload fallito', 400, ErrorCodes.VALIDATION_ERROR));
  });
};

export const uploadMessageFiles = wrap(
  baseUpload.fields([
    { name: 'files', maxCount: MAX_FILES },
    { name: 'file', maxCount: 1 },
  ]),
);

export const uploadEncryptedMessageFile = wrap(encryptedUpload.single('encryptedFile'));
