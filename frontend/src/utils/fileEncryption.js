function toBase64(bytes) {
  const bin = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(String(b64 || ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function toUtf8Bytes(str) {
  return new globalThis.TextEncoder().encode(String(str || ''));
}

function fromHex(hex) {
  const h = String(hex || '');
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(h.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function generateAttachmentId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function deriveAttachmentKey(conversationKeyBase64, attachmentId) {
  const keyStr = String(conversationKeyBase64 || '');
  const ikm = /^[0-9a-f]{64}$/i.test(keyStr) ? fromHex(keyStr) : fromBase64(keyStr);
  const hkdfKey = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new Uint8Array(0),
      info: toUtf8Bytes(attachmentId),
    },
    hkdfKey,
    256,
  );
  const rawKey = new Uint8Array(bits);
  return crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptFileBlob(fileOrBlob, conversationKeyBase64, attachmentId) {
  const key = await deriveAttachmentKey(conversationKeyBase64, attachmentId);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const plaintext = await fileOrBlob.arrayBuffer();
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  const encryptedBlob = new Blob([ciphertext], { type: 'application/octet-stream' });
  return { encryptedBlob, ivBase64: toBase64(iv), attachmentId };
}

export async function decryptFileBlob(
  encryptedBlob,
  conversationKeyBase64,
  attachmentId,
  ivBase64,
  mimeType,
) {
  const key = await deriveAttachmentKey(conversationKeyBase64, attachmentId);
  const iv = fromBase64(ivBase64);
  const ct = await encryptedBlob.arrayBuffer();
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new Blob([plaintext], { type: mimeType || 'application/octet-stream' });
}
