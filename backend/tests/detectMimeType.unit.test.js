import { detectMimeType, isAllowedMedia, fileTypeFromBuffer } from '../utils/detectMimeType.js';

describe('detectMimeType', () => {
  const JPEG_BUF = Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array(12).fill(0)]);
  const PNG_BUF = Buffer.from([0x89, 0x50, 0x4e, 0x47, ...Array(12).fill(0)]);
  const UNK_BUF = Buffer.from([0x00, 0x00, 0x00, 0x00, ...Array(12).fill(0)]);

  it('rileva JPEG', () => expect(detectMimeType(JPEG_BUF)).toBe('image/jpeg'));
  it('rileva PNG', () => expect(detectMimeType(PNG_BUF)).toBe('image/png'));
  it('null per sconosciuto', () => expect(detectMimeType(UNK_BUF)).toBeNull());
  it('null per buffer corto', () => expect(detectMimeType(Buffer.alloc(4))).toBeNull());

  it('isAllowedMedia accetta immagini', () => expect(isAllowedMedia(JPEG_BUF)).toBe(true));
  it('isAllowedMedia rifiuta sconosciuto', () => expect(isAllowedMedia(UNK_BUF)).toBe(false));

  it('fileTypeFromBuffer drop-in compat', async () => {
    const r = await fileTypeFromBuffer(JPEG_BUF);
    expect(r).toMatchObject({ mime: 'image/jpeg', ext: 'jpg' });
  });

  it('fileTypeFromBuffer → undefined per tipo ignoto', async () => {
    const r = await fileTypeFromBuffer(UNK_BUF);
    expect(r).toBeUndefined();
  });
});
