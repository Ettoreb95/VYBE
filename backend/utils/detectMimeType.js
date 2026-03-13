const SIGNATURES = [
  { mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff], offset: 0 },
  { mime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47], offset: 0 },
  { mime: 'image/gif', bytes: [0x47, 0x49, 0x46], offset: 0 },
  { mime: 'image/webp', bytes: [0x57, 0x45, 0x42, 0x50], offset: 8 },
  { mime: 'image/heic', bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 },
  { mime: 'video/mp4', bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 },
  { mime: 'video/webm', bytes: [0x1a, 0x45, 0xdf, 0xa3], offset: 0 },
  { mime: 'audio/mpeg', bytes: [0xff, 0xfb], offset: 0 },
  { mime: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46], offset: 0 },
];

export function detectMimeType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  for (const sig of SIGNATURES) {
    const slice = buffer.slice(sig.offset, sig.offset + sig.bytes.length);
    if (sig.bytes.every((b, i) => slice[i] === b)) return sig.mime;
  }
  return null;
}

export function isAllowedMedia(buffer, allowed = ['image/', 'video/', 'audio/']) {
  const mime = detectMimeType(buffer);
  return mime ? allowed.some((p) => mime.startsWith(p)) : false;
}

// Drop-in replacement per fileTypeFromBuffer
export async function fileTypeFromBuffer(buffer) {
  const mime = detectMimeType(buffer);
  if (!mime) return undefined;
  const ext = mime.split('/')[1].replace('jpeg', 'jpg').replace('mpeg', 'mp3');
  return { mime, ext };
}
