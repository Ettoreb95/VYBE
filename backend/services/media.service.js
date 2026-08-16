import { v2 as cloudinary } from 'cloudinary';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import logger from '../utils/logger.js';
import { detectMimeType } from '../utils/detectMimeType.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '..', 'public', 'uploads');

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VIDEO_MIME_TYPES = new Set(['video/mp4', 'video/webm']);

function isCloudinaryConfigured() {
  if (String(process.env.CLOUDINARY_URL || '').trim()) return true;
  const cn = String(process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const ak = String(process.env.CLOUDINARY_API_KEY || '').trim();
  const as = String(process.env.CLOUDINARY_API_SECRET || '').trim();
  return Boolean(cn && ak && as);
}

function ensureProvider() {
  if (isCloudinaryConfigured()) {
    cloudinary.config({ secure: true });
    return { provider: 'cloudinary' };
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('CLOUDINARY_NOT_CONFIGURED');
  }
  return { provider: 'local' };
}

function publicUrlFor(relativePath) {
  const base = String(process.env.BACKEND_URL || '').replace(/\/+$/, '');
  if (!base) return relativePath;
  return `${base}${relativePath.startsWith('/') ? '' : '/'}${relativePath}`;
}

function makePublicId(prefix) {
  const token = crypto.randomBytes(16).toString('hex');
  return `${prefix}_${token}`;
}

async function writeLocalFile(buffer, { kind, ext }) {
  await fs.promises.mkdir(uploadsDir, { recursive: true });
  const publicId = makePublicId(kind);
  const filename = `${publicId}.${ext}`;
  const abs = path.join(uploadsDir, filename);
  await fs.promises.writeFile(abs, buffer);
  const url = publicUrlFor(`/public/uploads/${filename}`);
  return { url, publicId, abs };
}

async function uploadStreamToCloudinary(buffer, options, resourceType) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      if (!result) return reject(new Error('CLOUDINARY_NO_RESULT'));
      resolve({ result, resourceType });
    });
    stream.end(buffer);
  });
}

export async function uploadImage(buffer, options = {}) {
  const { provider } = ensureProvider();
  const folder = options.folder || 'media/images';

  if (provider === 'cloudinary') {
    const { result } = await uploadStreamToCloudinary(
      buffer,
      {
        folder: `vybe/${folder}`,
        resource_type: 'image',
        transformation: [{ quality: 'auto:good', fetch_format: 'auto' }],
        invalidate: true,
      },
      'image',
    );
    return {
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width ?? null,
      height: result.height ?? null,
    };
  }

  const detected = detectMimeType(buffer);
  if (!detected || !IMAGE_MIME_TYPES.has(detected)) {
    throw new Error('INVALID_IMAGE_TYPE');
  }

  const localPublicId = makePublicId('image');
  const filename = `${localPublicId}.webp`;
  const abs = path.join(uploadsDir, filename);
  await fs.promises.mkdir(uploadsDir, { recursive: true });
  const info = await sharp(buffer).rotate().webp({ quality: 80 }).toFile(abs);
  return {
    url: publicUrlFor(`/public/uploads/${filename}`),
    publicId: localPublicId,
    width: info?.width ?? null,
    height: info?.height ?? null,
  };
}

export async function uploadVideo(buffer, options = {}) {
  const { provider } = ensureProvider();
  const folder = options.folder || 'media/videos';

  if (provider === 'cloudinary') {
    const { result } = await uploadStreamToCloudinary(
      buffer,
      {
        folder: `vybe/${folder}`,
        resource_type: 'video',
        invalidate: true,
      },
      'video',
    );

    const thumbnail = generateThumbnail(result.public_id);
    return {
      url: result.secure_url,
      publicId: result.public_id,
      duration: result.duration ?? null,
      thumbnail,
    };
  }

  const detected = detectMimeType(buffer);
  if (!detected || !VIDEO_MIME_TYPES.has(detected)) {
    throw new Error('INVALID_VIDEO_TYPE');
  }
  const ext = detected === 'video/webm' ? 'webm' : 'mp4';
  const stored = await writeLocalFile(buffer, { kind: 'video', ext });
  return { url: stored.url, publicId: stored.publicId, duration: null, thumbnail: null };
}

export async function deleteMedia(publicId) {
  const { provider } = ensureProvider();
  if (provider === 'cloudinary') {
    const candidates = ['image', 'video', 'raw'];
    for (const resource_type of candidates) {
      try {
        const out = await cloudinary.uploader.destroy(publicId, { resource_type });
        if (out?.result === 'ok') return true;
      } catch (_e) {
        void _e;
      }
    }
    return false;
  }

  const candidates = ['webp', 'jpg', 'jpeg', 'png', 'mp4', 'webm'];
  for (const ext of candidates) {
    const abs = path.join(uploadsDir, `${publicId}.${ext}`);
    try {
      await fs.promises.unlink(abs);
      return true;
    } catch (_e) {
      void _e;
    }
  }
  return false;
}

export function generateThumbnail(videoPublicId) {
  if (!isCloudinaryConfigured()) return null;
  cloudinary.config({ secure: true });
  return cloudinary.url(videoPublicId, {
    resource_type: 'video',
    format: 'jpg',
    transformation: [
      { start_offset: 'auto' },
      { width: 640, height: 360, crop: 'fill' },
      { quality: 'auto:good', fetch_format: 'auto' },
    ],
    secure: true,
  });
}

export function resizeImage(publicId, width, height) {
  if (!isCloudinaryConfigured()) return null;
  cloudinary.config({ secure: true });
  const w = Number(width);
  const h = Number(height);
  const transformation = [];
  if (Number.isFinite(w) && w > 0) transformation.push({ width: Math.floor(w) });
  if (Number.isFinite(h) && h > 0) transformation.push({ height: Math.floor(h) });
  if (transformation.length) transformation.push({ crop: 'fill' });
  transformation.push({ quality: 'auto:good', fetch_format: 'auto' });
  return cloudinary.url(publicId, { transformation, secure: true });
}

export function transformUrl(inputUrl, { w, h, format } = {}) {
  if (!isCloudinaryConfigured()) return null;
  cloudinary.config({ secure: true });
  const width = Number(w);
  const height = Number(h);
  const transformation = [];
  if (Number.isFinite(width) && width > 0) transformation.push({ width: Math.floor(width) });
  if (Number.isFinite(height) && height > 0) transformation.push({ height: Math.floor(height) });
  if (transformation.length) transformation.push({ crop: 'fill' });
  transformation.push({ quality: 'auto:good', fetch_format: format || 'auto' });
  return cloudinary.url(inputUrl, { type: 'fetch', transformation, secure: true });
}

export async function uploadToCloudinary(input, folder = 'posts') {
  const { provider } = ensureProvider();
  if (provider !== 'cloudinary') {
    const buffer =
      typeof input === 'string' ? await fs.promises.readFile(input).catch(() => null) : input;
    if (!Buffer.isBuffer(buffer)) throw new Error('INVALID_MEDIA_INPUT');
    const detected = detectMimeType(buffer);
    if (detected && IMAGE_MIME_TYPES.has(detected)) {
      const out = await uploadImage(buffer, { folder });
      return { url: out.url, publicId: out.publicId };
    }
    if (detected && VIDEO_MIME_TYPES.has(detected)) {
      const out = await uploadVideo(buffer, { folder });
      return { url: out.url, publicId: out.publicId };
    }
    const stored = await writeLocalFile(buffer, { kind: 'file', ext: 'bin' });
    return { url: stored.url, publicId: stored.publicId };
  }

  if (typeof input === 'string') {
    const result = await cloudinary.uploader.upload(input, {
      folder: `vybe/${folder}`,
      resource_type: 'auto',
      transformation: [{ quality: 'auto:good', fetch_format: 'auto' }],
      invalidate: true,
    });
    return { url: result.secure_url, publicId: result.public_id };
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `vybe/${folder}`,
        resource_type: 'auto',
        transformation: [{ quality: 'auto:good', fetch_format: 'auto' }],
        invalidate: true,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    stream.end(input);
  });
}

export function deriveAttachmentKey(conversationKeyHex, attachmentId) {
  const ikm = Buffer.from(String(conversationKeyHex || ''), 'hex');
  if (ikm.length !== 32) throw new Error('INVALID_CONVERSATION_KEY');
  const info = Buffer.from(String(attachmentId || ''), 'utf8');
  if (!info.length) throw new Error('ATTACHMENT_ID_REQUIRED');
  const out = crypto.hkdfSync('sha256', ikm, Buffer.alloc(0), info, 32);
  return Buffer.from(out).toString('hex');
}

export async function uploadEncryptedBlobToCloudinary(
  localFilePath,
  { folder = 'messages-encrypted', publicId } = {},
) {
  const { provider } = ensureProvider();
  if (provider !== 'cloudinary') {
    throw new Error('CLOUDINARY_NOT_CONFIGURED');
  }

  try {
    const result = await cloudinary.uploader.upload(localFilePath, {
      folder: `vybe/${folder}`,
      resource_type: 'raw',
      public_id: publicId || undefined,
      use_filename: false,
      unique_filename: true,
      overwrite: false,
      invalidate: true,
    });
    return {
      url: result.secure_url,
      publicId: result.public_id,
      resourceType: result.resource_type,
    };
  } finally {
    try {
      await fs.promises.unlink(localFilePath);
    } catch {}
  }
}

export async function deleteFromCloudinary(publicId, options) {
  const { provider } = ensureProvider();
  if (provider !== 'cloudinary') {
    logger.warn('deleteFromCloudinary called without Cloudinary configured', { publicId });
    return null;
  }
  return cloudinary.uploader.destroy(publicId, options);
}
