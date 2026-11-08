import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import EncryptedBackup from '../models/encryptedBackup.model.js';
import deviceService from './device.service.js';
import {
  assertBase64Url,
  assertIdentifier,
  assertNoForbiddenFields,
  assertNonEmptyString,
  assertPositiveInteger,
  generateOpaqueId,
  sanitizeBackupMetadata,
} from '../utils/e2eeV2.js';

function validateKdfParams(kdfName, params) {
  if (kdfName === 'argon2id') {
    return {
      memoryKiB: assertPositiveInteger(params.memoryKiB, 'kdf.params.memoryKiB'),
      iterations: assertPositiveInteger(params.iterations, 'kdf.params.iterations'),
      parallelism: assertPositiveInteger(params.parallelism, 'kdf.params.parallelism'),
    };
  }

  return {
    cost: assertPositiveInteger(params.cost, 'kdf.params.cost'),
    blockSize: assertPositiveInteger(params.blockSize, 'kdf.params.blockSize'),
    parallelism: assertPositiveInteger(params.parallelism, 'kdf.params.parallelism'),
  };
}

function validateBackupPayload(payload = {}) {
  assertNoForbiddenFields(payload);

  const backupVersion = assertNonEmptyString(
    payload.backupVersion || 'E2EE_V2_BACKUP_1',
    'backupVersion',
    128,
  );
  const deviceId = assertIdentifier(payload.deviceId, 'deviceId', 128);
  const kdf = payload.kdf || {};
  const metadata = sanitizeBackupMetadata(payload.metadata || {});
  const recoveryKeyConfigured = payload.recoveryKeyConfigured === true;

  if (!recoveryKeyConfigured) {
    throw new AppError(
      'recoveryKeyConfigured must be true for encrypted backups',
      400,
      ErrorCodes.VALIDATION_ERROR,
      'recoveryKeyConfigured',
    );
  }

  if (!kdf || typeof kdf !== 'object' || Array.isArray(kdf)) {
    throw new AppError('Invalid kdf', 400, ErrorCodes.VALIDATION_ERROR, 'kdf');
  }

  const kdfName = assertNonEmptyString(kdf.name, 'kdf.name', 64).toLowerCase();
  if (!['argon2id', 'scrypt'].includes(kdfName)) {
    throw new AppError('Invalid kdf.name', 400, ErrorCodes.VALIDATION_ERROR, 'kdf.name');
  }

  assertBase64Url(kdf.salt, 'kdf.salt');
  if (!kdf.params || typeof kdf.params !== 'object' || Array.isArray(kdf.params)) {
    throw new AppError('Invalid kdf.params', 400, ErrorCodes.VALIDATION_ERROR, 'kdf.params');
  }

  return {
    backupVersion,
    deviceId,
    kdf: {
      name: kdfName,
      salt: assertBase64Url(kdf.salt, 'kdf.salt', 16),
      params: validateKdfParams(kdfName, kdf.params),
    },
    recoveryKeyConfigured,
    ciphertext: assertBase64Url(payload.ciphertext, 'ciphertext', 16),
    iv: assertBase64Url(payload.iv, 'iv', 12),
    authTag: assertBase64Url(payload.authTag, 'authTag', 16),
    metadata,
  };
}

function sanitizeBackup(backup) {
  return {
    backupId: backup.backupId,
    userId: String(backup.userId),
    deviceId: backup.deviceId,
    status: backup.status,
    backupVersion: backup.backupVersion,
    kdf: backup.kdf,
    ciphertext: backup.ciphertext,
    iv: backup.iv,
    authTag: backup.authTag,
    metadata: backup.metadata || {},
    rotatedAt: backup.rotatedAt,
    revokedAt: backup.revokedAt,
    createdAt: backup.createdAt,
    updatedAt: backup.updatedAt,
  };
}

export async function createOrRotateBackup({ userId, payload }) {
  const normalized = validateBackupPayload(payload);
  const device = await deviceService.getOwnedDeviceOrThrow(userId, normalized.deviceId);

  if (device.status === 'revoked') {
    throw new AppError('Device revoked', 409, 'DEVICE_REVOKED');
  }

  const reusedNonceOrSalt = await EncryptedBackup.exists({
    userId,
    $or: [
      { 'kdf.salt': normalized.kdf.salt },
      { iv: normalized.iv },
      { authTag: normalized.authTag },
    ],
  });
  if (reusedNonceOrSalt) {
    throw new AppError('Backup nonce, salt, or authTag already used', 409, 'BACKUP_NONCE_REUSE');
  }

  const now = new Date();
  await EncryptedBackup.updateMany(
    { userId, status: 'active' },
    { $set: { status: 'revoked', revokedAt: now, rotatedAt: now } },
  );

  const backup = await EncryptedBackup.create({
    backupId: generateOpaqueId('bak_'),
    userId,
    deviceId: normalized.deviceId,
    status: 'active',
    backupVersion: normalized.backupVersion,
    kdf: normalized.kdf,
    ciphertext: normalized.ciphertext,
    iv: normalized.iv,
    authTag: normalized.authTag,
    metadata: normalized.metadata,
  });

  const selected = await EncryptedBackup.findById(backup._id)
    .select('+ciphertext +iv +authTag')
    .lean();

  return {
    statusCode: 201,
    message: 'Backup crittografato salvato',
    data: sanitizeBackup(selected),
  };
}

export async function getBackup({ userId }) {
  const backup = await EncryptedBackup.findOne({ userId, status: 'active' })
    .select('+ciphertext +iv +authTag')
    .lean();

  if (!backup) {
    throw new AppError('Backup not found', 404, 'BACKUP_NOT_FOUND');
  }

  return {
    statusCode: 200,
    message: 'Backup caricato',
    data: sanitizeBackup(backup),
  };
}

export async function deleteBackup({ userId }) {
  const backup = await EncryptedBackup.findOne({ userId, status: 'active' });
  if (!backup) {
    throw new AppError('Backup not found', 404, 'BACKUP_NOT_FOUND');
  }

  backup.status = 'deleted';
  backup.revokedAt = new Date();
  await backup.save();

  return {
    statusCode: 200,
    message: 'Backup revocato',
    data: {
      backupId: backup.backupId,
      status: backup.status,
      revokedAt: backup.revokedAt,
    },
  };
}

const backupService = {
  createOrRotateBackup,
  getBackup,
  deleteBackup,
};

export default backupService;
