import crypto from 'crypto';
import AppError from './AppError.js';
import { ErrorCodes } from './errorCodes.js';

export const E2EE_V2_PROTOCOL = 'E2EE_V2';
export const DEVICE_PLATFORMS = ['web', 'ios', 'android', 'desktop'];
export const RESERVED_PREKEY_TTL_MS = 10 * 60 * 1000;
export const SIGNED_PREKEY_TTL_DAYS = 30;
export const ONE_TIME_PREKEY_TTL_DAYS = 30;

const FORBIDDEN_FIELD_NAMES = new Set([
  'privatekey',
  'private_key',
  'encryptedprivatekey',
  'encrypted_private_key',
  'rootkey',
  'root_key',
  'chainkey',
  'chain_key',
  'sendingchainkey',
  'sending_chain_key',
  'receivingchainkey',
  'receiving_chain_key',
  'skippedkeys',
  'skipped_keys',
  'conversationkey',
  'conversation_key',
  'recoveryphrase',
  'recovery_phrase',
  'recoverykey',
  'recovery_key',
  'plaintext',
]);

function base64UrlToBuffer(value) {
  const normalized = String(value || '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const padding = normalized.length % 4;
  const padded = padding ? normalized.padEnd(normalized.length + (4 - padding), '=') : normalized;
  return Buffer.from(padded, 'base64');
}

function listForbiddenPaths(value, path = '') {
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) => listForbiddenPaths(entry, `${path}[${index}]`));
  }

  if (!value || typeof value !== 'object') return [];

  return Object.entries(value).flatMap(([key, child]) => {
    const nextPath = path ? `${path}.${key}` : key;
    const childHits = listForbiddenPaths(child, nextPath);
    if (FORBIDDEN_FIELD_NAMES.has(String(key).toLowerCase())) {
      return [nextPath, ...childHits];
    }
    return childHits;
  });
}

function throwValidation(message, field = null, code = ErrorCodes.VALIDATION_ERROR) {
  throw new AppError(message, 400, code, field);
}

export function generateOpaqueId(prefix) {
  return `${prefix}${crypto.randomUUID().replace(/-/g, '')}`;
}

export function assertNoForbiddenFields(payload) {
  const hits = listForbiddenPaths(payload);
  if (hits.length > 0) {
    throwValidation(`Forbidden field in payload: ${hits[0]}`, hits[0]);
  }
}

export function assertEnum(value, allowed, field) {
  if (!allowed.includes(value)) {
    throwValidation(`Invalid ${field}`, field);
  }
}

export function assertNonEmptyString(value, field, maxLength = 512) {
  if (typeof value !== 'string' || !value.trim()) {
    throwValidation(`Invalid ${field}`, field);
  }
  if (value.length > maxLength) {
    throwValidation(`${field} too long`, field);
  }
  return value.trim();
}

export function assertBase64Url(value, field, minBytes = 1) {
  const normalized = String(value || '').trim();
  if (!normalized || !/^[A-Za-z0-9\-_]+$/.test(normalized)) {
    throwValidation(`Invalid ${field}`, field);
  }
  let decoded;
  try {
    decoded = base64UrlToBuffer(normalized);
  } catch {
    throwValidation(`Invalid ${field}`, field);
  }
  if (!decoded || decoded.length < minBytes) {
    throwValidation(`Invalid ${field}`, field);
  }
  return normalized;
}

export function toFutureDate(days) {
  const out = new Date();
  out.setDate(out.getDate() + days);
  return out;
}

export async function verifySignedPreKeySignature({ signingKeyPublic, signedPreKeyPublic, signature }) {
  const publicKeyBytes = base64UrlToBuffer(assertBase64Url(signingKeyPublic, 'signingKeyPublic'));
  const signedPreKeyBytes = base64UrlToBuffer(assertBase64Url(signedPreKeyPublic, 'signedPreKey.publicKey'));
  const signatureBytes = base64UrlToBuffer(assertBase64Url(signature, 'signedPreKey.signature'));

  try {
    if (publicKeyBytes.length === 32) {
      const subtle = crypto.webcrypto?.subtle;
      if (subtle) {
        const key = await subtle.importKey(
          'raw',
          publicKeyBytes,
          { name: 'Ed25519' },
          false,
          ['verify'],
        );
        return await subtle.verify('Ed25519', key, signatureBytes, signedPreKeyBytes);
      }
    }
  } catch {}

  try {
    const keyObject = crypto.createPublicKey({
      key: publicKeyBytes,
      format: 'der',
      type: 'spki',
    });
    return crypto.verify(null, signedPreKeyBytes, keyObject, signatureBytes);
  } catch {
    return false;
  }
}

export async function assertSignedPreKeySignature(payload) {
  const valid = await verifySignedPreKeySignature({
    signingKeyPublic: payload.signingKeyPublic,
    signedPreKeyPublic: payload.signedPreKey.publicKey,
    signature: payload.signedPreKey.signature,
  });

  if (!valid) {
    throw new AppError('Invalid signed prekey signature', 422, 'PREKEY_SIGNATURE_INVALID');
  }
}

export function sanitizeBackupMetadata(rawMetadata = {}) {
  if (!rawMetadata || typeof rawMetadata !== 'object' || Array.isArray(rawMetadata)) {
    throwValidation('Invalid metadata', 'metadata');
  }

  const allowedKeys = new Set([
    'encryptedBundleSchemaVersion',
    'createdByPlatform',
    'itemCount',
    'hasSessionArchive',
  ]);

  const output = {};
  for (const [key, value] of Object.entries(rawMetadata)) {
    if (!allowedKeys.has(key)) continue;
    output[key] = value;
  }
  return output;
}

export function assertPositiveInteger(value, field) {
  if (!Number.isInteger(value) || value < 0) {
    throwValidation(`Invalid ${field}`, field);
  }
  return value;
}

export function assertIdentifier(value, field, maxLength = 128) {
  const normalized = assertNonEmptyString(value, field, maxLength);
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(normalized)) {
    throwValidation(`Invalid ${field}`, field);
  }
  return normalized;
}
