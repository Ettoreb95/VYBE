import { v2 as cloudinary } from 'cloudinary';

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

export async function deleteFromCloudinary(publicId, options) {
  return cloudinary.uploader.destroy(publicId, options);
}
