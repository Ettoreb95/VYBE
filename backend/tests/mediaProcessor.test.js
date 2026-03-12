import { jest } from '@jest/globals';
import path from 'path';
import os from 'os';
import fs from 'fs/promises';
import fsSync from 'fs';

jest.unstable_mockModule('sharp', () => ({
  __esModule: true,
  default: jest.fn().mockReturnValue({
    resize: jest.fn().mockReturnThis(),
    webp: jest.fn().mockReturnThis(),
    jpeg: jest.fn().mockReturnThis(),
    toFile: jest.fn().mockImplementation(async (out) => {
      try {
        fsSync.writeFileSync(out, Buffer.from([0x00]));
      } catch {}
      return { size: 1024 };
    }),
  }),
}));

const { processImage } = await import('../utils/mediaProcessor.js');

describe('mediaProcessor', () => {
  it('should process image and return webp', async () => {
    const tmpInput = path.join(os.tmpdir(), `test-input-${Date.now()}.jpg`);
    // Crea un JPEG minimale per permettere fs.stat dell'input
    const minJpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00,
      0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
    ]);
    fsSync.writeFileSync(tmpInput, minJpeg);
    const result = await processImage(tmpInput, os.tmpdir(), 'avatar');
    expect(result.filename).toMatch(/\.webp$/);
    expect(result.size).toBeGreaterThan(0);
    // Cleanup
    await fs.unlink(result.path).catch(() => {});
  });

  it('should throw on unknown profile', async () => {
    await expect(processImage('/tmp/x.jpg', '/tmp', 'unknown')).rejects.toThrow('Unknown profile');
  });
});
