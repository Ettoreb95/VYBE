import { v2 as cloudinary } from 'cloudinary';
import crypto from 'crypto';
import fs from 'fs';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

/**
 * Upload buffer su Cloudinary con ottimizzazione automatica
 * @param {Buffer} buffer - file buffer da sharp
 * @param {string} folder - 'profiles' | 'posts' | 'stories'
 * @returns {Promise<{url: string, publicId: string}>}
 */
export async function uploadToCloudinary(input, folder = 'posts') {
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
  return cloudinary.uploader.destroy(publicId, options);
}
