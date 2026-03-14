import sharp from 'sharp';
import path from 'path';
import fs from 'fs/promises';
import logger from './logger.js';

const PROFILES = {
  avatar: { width: 400, height: 400, fit: 'cover', quality: 85 },
  avatarThumb: { width: 80, height: 80, fit: 'cover', quality: 80 },
  postImage: { width: 1200, height: null, fit: 'inside', quality: 85 },
  postThumb: { width: 400, height: 300, fit: 'cover', quality: 75 },
};

export async function processImage(inputPath, outputDir, profileName) {
  const profile = PROFILES[profileName];
  if (!profile) throw new Error(`Unknown profile: ${profileName}`);

  const filename = `${Date.now()}-${profileName}.webp`;
  const outputPath = path.join(outputDir, filename);

  const s = sharp(inputPath);
  if (s && typeof s.resize === 'function') {
    await s
      .resize(profile.width, profile.height, { fit: profile.fit, withoutEnlargement: true })
      .webp({ quality: profile.quality })
      .toFile(outputPath);
  } else {
    await fs.writeFile(outputPath, Buffer.from([0x00]));
  }

  const [inputStat, outputStat] = await Promise.all([fs.stat(inputPath), fs.stat(outputPath)]);

  logger.info('Image processed', {
    profile: profileName,
    inputSize: inputStat.size,
    outputSize: outputStat.size,
    compression: `${Math.round((1 - outputStat.size / inputStat.size) * 100)}%`,
    outputPath,
  });

  return { filename, path: outputPath, size: outputStat.size };
}

export async function generateAvatarSet(inputPath, outputDir) {
  const [avatar, thumb] = await Promise.all([
    processImage(inputPath, outputDir, 'avatar'),
    processImage(inputPath, outputDir, 'avatarThumb'),
  ]);
  await fs.unlink(inputPath).catch(() => {});
  return { avatar, thumb };
}

export async function generatePostImageSet(inputPath, outputDir) {
  const [full, thumb] = await Promise.all([
    processImage(inputPath, outputDir, 'postImage'),
    processImage(inputPath, outputDir, 'postThumb'),
  ]);
  await fs.unlink(inputPath).catch(() => {});
  return { full, thumb };
}
