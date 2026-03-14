import { jest } from '@jest/globals';

const instance = {
  resize: jest.fn().mockReturnValue(null), // set in setup below
  webp: jest.fn().mockReturnValue(null),
  jpeg: jest.fn().mockReturnValue(null),
  png: jest.fn().mockReturnValue(null),
  toFile: jest.fn().mockResolvedValue({ size: 1024, width: 100, height: 100 }),
  toBuffer: jest.fn().mockResolvedValue(Buffer.from('mock')),
  metadata: jest.fn().mockResolvedValue({ width: 100, height: 100, format: 'jpeg' }),
};

const sharp = jest.fn().mockImplementation(() => instance);
// Chain setup
instance.resize.mockReturnValue(instance);
instance.webp.mockReturnValue(instance);
instance.jpeg.mockReturnValue(instance);
instance.png.mockReturnValue(instance);
export default sharp;
