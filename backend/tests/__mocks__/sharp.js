import fs from 'fs/promises';
import path from 'path';

const instance = {
  rotate: () => instance,
  resize: () => instance,
  webp: () => instance,
  jpeg: () => instance,
  png: () => instance,
  toFile: async (outputPath) => {
    const dir = path.dirname(outputPath);
    await fs.mkdir(dir, { recursive: true }).catch(() => {});
    await fs.writeFile(outputPath, Buffer.from('mock'));
    return { size: 1024, width: 100, height: 100 };
  },
  toBuffer: async () => Buffer.from('mock'),
  metadata: async () => ({ width: 100, height: 100, format: 'jpeg' }),
};

export default function sharp() {
  return instance;
}
