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
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ctHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
};

export const hashEmail = (email) => {
  const salt = process.env.LOG_IP_SALT || 'default-salt';
  return crypto.createHmac('sha256', salt).update(String(email).toLowerCase()).digest('hex');
};
