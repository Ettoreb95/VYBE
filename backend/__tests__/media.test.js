import { jest } from '@jest/globals';

const ORIGINAL_ENV = process.env;

function makeUploadStreamMock({ result }) {
  return (options, cb) => {
    const stream = {
      end: () => {
        cb(null, { ...result, ...options });
      },
    };
    return stream;
  };
}

describe('media.service', () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.resetModules();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  test('uploadImage (cloudinary) returns url/publicId/width/height', async () => {
    process.env.CLOUDINARY_URL = 'cloudinary://test:test@test';

    const uploader = {
      upload_stream: makeUploadStreamMock({
        result: {
          secure_url: 'https://cdn.example/image.webp',
          public_id: 'vybe/media/images/abc',
          width: 100,
          height: 200,
        },
      }),
      destroy: jest.fn(async () => ({ result: 'ok' })),
    };

    jest.unstable_mockModule('cloudinary', () => ({
      v2: {
        uploader,
        url: jest.fn(() => 'https://cdn.example/thumb.jpg'),
        config: jest.fn(),
      },
    }));

    const { uploadImage } = await import('../services/media.service.js');
    const out = await uploadImage(Buffer.from('test'), { folder: 'media/images' });
    expect(out).toEqual({
      url: 'https://cdn.example/image.webp',
      publicId: 'vybe/media/images/abc',
      width: 100,
      height: 200,
    });
  });

  test('uploadVideo (cloudinary) returns url/publicId/duration/thumbnail', async () => {
    process.env.CLOUDINARY_URL = 'cloudinary://test:test@test';

    const uploader = {
      upload_stream: makeUploadStreamMock({
        result: {
          secure_url: 'https://cdn.example/video.mp4',
          public_id: 'vybe/media/videos/vid',
          duration: 12.34,
        },
      }),
      destroy: jest.fn(async () => ({ result: 'ok' })),
    };

    const url = jest.fn(() => 'https://cdn.example/thumb.jpg');

    jest.unstable_mockModule('cloudinary', () => ({
      v2: {
        uploader,
        url,
        config: jest.fn(),
      },
    }));

    const { uploadVideo } = await import('../services/media.service.js');
    const out = await uploadVideo(Buffer.from('test'), { folder: 'media/videos' });
    expect(out.url).toBe('https://cdn.example/video.mp4');
    expect(out.publicId).toBe('vybe/media/videos/vid');
    expect(out.duration).toBe(12.34);
    expect(out.thumbnail).toBe('https://cdn.example/thumb.jpg');
  });

  test('deleteMedia (cloudinary) returns true when any destroy succeeds', async () => {
    process.env.CLOUDINARY_URL = 'cloudinary://test:test@test';

    const uploader = {
      destroy: jest
        .fn()
        .mockRejectedValueOnce(new Error('not image'))
        .mockResolvedValueOnce({ result: 'ok' }),
      upload_stream: makeUploadStreamMock({ result: { secure_url: '', public_id: '' } }),
    };

    jest.unstable_mockModule('cloudinary', () => ({
      v2: {
        uploader,
        url: jest.fn(() => ''),
        config: jest.fn(),
      },
    }));

    const { deleteMedia } = await import('../services/media.service.js');
    const ok = await deleteMedia('some-public-id');
    expect(ok).toBe(true);
    expect(uploader.destroy).toHaveBeenCalled();
  });

  test('uploadImage (local) stores webp under /public/uploads when Cloudinary not configured (non-production)', async () => {
    delete process.env.CLOUDINARY_URL;
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    process.env.NODE_ENV = 'test';

    const { uploadImage } = await import('../services/media.service.js');
    const jpegHeader = Buffer.from([
      0xff, 0xd8, 0xff, 0x00, 0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88,
    ]);
    const out = await uploadImage(jpegHeader);
    expect(out.url).toMatch(/\/public\/uploads\/image_[a-f0-9]{32}\.webp$/);
    expect(out.publicId).toMatch(/^image_[a-f0-9]{32}$/);
    expect(out.width).toBe(100);
    expect(out.height).toBe(100);
  });
});
