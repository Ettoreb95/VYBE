import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;

export const hashSha256Lowercase = (value) => {
  return crypto.createHash('sha256').update(String(value).toLowerCase()).digest('hex');
};

export const generateConversationKey = () => {
  return crypto.randomBytes(KEY_LENGTH).toString('hex');
};

export const encryptMessage = (plaintext, hexKey) => {
  const key = Buffer.from(hexKey, 'hex').slice(0, KEY_LENGTH);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
};

export const decryptMessage = (ciphertext, iv, authTag, hexKey) => {
  const key = Buffer.from(hexKey, 'hex').slice(0, KEY_LENGTH);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(authTag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
};

const FIELD_KEY = () => {
  const raw = process.env.MASTER_ENCRYPTION_KEY || 'a'.repeat(64);
  return Buffer.from(raw.slice(0, 64), 'hex').slice(0, KEY_LENGTH);
};

export const encryptField = (plaintext) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, FIELD_KEY(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${encrypted.toString('hex')}:${authTag.toString('hex')}`;
};

export const decryptField = (encrypted) => {
  const [ivHex, ctHex, tagHex] = encrypted.split(':');
  const decipher = crypto.createDecipheriv(ALGORITHM, FIELD_KEY(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(ctHex, 'hex')), decipher.final()]);
  return decrypted.toString('utf8');
};

/**
 * Salt per l'hashing di IP/email nei log e negli audit.
 * Non esiste un fallback: se manca, non viene prodotto alcun valore.
 */
export const getLogIpSalt = () => String(process.env.LOG_IP_SALT || '').trim();

/**
 * Hash non reversibile di un IP per i log. Ritorna null se il salt non è
 * configurato: meglio nessun IP che un IP in chiaro o hashato in modo prevedibile.
 */
export const hashIp = (ip) => {
  const salt = getLogIpSalt();
  if (!salt) return null;
  return crypto
    .createHmac('sha256', salt)
    .update(String(ip || 'unknown'))
    .digest('hex');
};

export const hashEmail = (email) => {
  const salt = getLogIpSalt();
  if (!salt) throw new Error('LOG_IP_SALT is required');
  return crypto.createHmac('sha256', salt).update(String(email).toLowerCase()).digest('hex');
};

const isBase64 = (s) => {
  if (typeof s !== 'string') return false;
  try {
    return Buffer.from(s, 'base64').toString('base64') === s.replace(/\n|\r/g, '');
  } catch {
    return false;
  }
};

export const decryptConversationKey = (encryptedKey, _keyVersion = '1') => {
  if (!encryptedKey || !encryptedKey.iv || !encryptedKey.ciphertext || !encryptedKey.authTag) {
    throw new Error('Invalid encrypted key');
  }
  const master = (process.env.MASTER_ENCRYPTION_KEY || 'a'.repeat(64)).slice(0, 64);
  const k = Buffer.from(master, 'hex').slice(0, KEY_LENGTH);
  const ivBuf = isBase64(encryptedKey.iv)
    ? Buffer.from(encryptedKey.iv, 'base64')
    : Buffer.from(encryptedKey.iv, 'hex');
  const tagBuf = isBase64(encryptedKey.authTag)
    ? Buffer.from(encryptedKey.authTag, 'base64')
    : Buffer.from(encryptedKey.authTag, 'hex');
  const ctBuf = isBase64(encryptedKey.ciphertext)
    ? Buffer.from(encryptedKey.ciphertext, 'base64')
    : Buffer.from(encryptedKey.ciphertext, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, k, ivBuf);
  decipher.setAuthTag(tagBuf);
  const decrypted = Buffer.concat([decipher.update(ctBuf), decipher.final()]);
  return decrypted.toString('hex');
};
