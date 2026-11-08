import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import User from '../models/user.model.js';
import Device from '../models/device.model.js';
import SignedPreKey from '../models/signedPreKey.model.js';
import OneTimePreKey from '../models/oneTimePreKey.model.js';
import {
  DEVICE_PLATFORMS,
  E2EE_V2_PROTOCOL,
  ONE_TIME_PREKEY_TTL_DAYS,
  SIGNED_PREKEY_TTL_DAYS,
  assertBase64Url,
  assertEnum,
  assertIdentifier,
  assertNoForbiddenFields,
  assertSignedPreKeySignature,
  generateOpaqueId,
  toFutureDate,
} from '../utils/e2eeV2.js';

function mapDuplicateKey(error) {
  if (error?.code === 11000) {
    throw new AppError('Duplicate key material', 409, 'DUPLICATE_KEY');
  }
  throw error;
}

function sanitizeDevice(device) {
  return {
    deviceId: device.deviceId,
    label: device.label,
    platform: device.platform,
    protocolVersion: device.protocolVersion,
    status: device.status,
    isPrimary: device.isPrimary,
    lastSeenAt: device.lastSeenAt,
    revokedAt: device.revokedAt,
    currentSignedPreKeyId: device.currentSignedPreKeyId,
    createdAt: device.createdAt,
    updatedAt: device.updatedAt,
  };
}

function validateRegisterPayload(payload = {}) {
  assertNoForbiddenFields(payload);

  const label = typeof payload.label === 'string' ? payload.label.trim() : '';
  const platform = payload.platform || 'web';
  const protocolVersion = payload.protocolVersion || E2EE_V2_PROTOCOL;
  const identityKeyPublic = assertBase64Url(payload.identityKeyPublic, 'identityKeyPublic');
  const signingKeyPublic = assertBase64Url(payload.signingKeyPublic, 'signingKeyPublic');
  const signedPreKey = payload.signedPreKey || {};
  const oneTimePreKeys = Array.isArray(payload.oneTimePreKeys) ? payload.oneTimePreKeys : [];

  assertEnum(platform, DEVICE_PLATFORMS, 'platform');
  assertEnum(protocolVersion, [E2EE_V2_PROTOCOL], 'protocolVersion');
  assertIdentifier(signedPreKey.keyId, 'signedPreKey.keyId', 128);
  assertBase64Url(signedPreKey.publicKey, 'signedPreKey.publicKey');
  assertBase64Url(signedPreKey.signature, 'signedPreKey.signature');

  if (oneTimePreKeys.length < 25 || oneTimePreKeys.length > 100) {
    throw new AppError(
      'oneTimePreKeys must contain between 25 and 100 items',
      400,
      ErrorCodes.VALIDATION_ERROR,
      'oneTimePreKeys',
    );
  }

  const otkIds = new Set();
  for (const [index, key] of oneTimePreKeys.entries()) {
    const keyId = assertIdentifier(key?.keyId, `oneTimePreKeys[${index}].keyId`, 128);
    if (otkIds.has(keyId)) {
      throw new AppError(
        'Duplicate one-time prekey keyId in payload',
        400,
        ErrorCodes.VALIDATION_ERROR,
        `oneTimePreKeys[${index}].keyId`,
      );
    }
    otkIds.add(keyId);
    assertBase64Url(key?.publicKey, `oneTimePreKeys[${index}].publicKey`);
  }

  return {
    label,
    platform,
    protocolVersion,
    identityKeyPublic,
    signingKeyPublic,
    signedPreKey,
    oneTimePreKeys,
  };
}

async function assertUserExists(userId) {
  const exists = await User.exists({ _id: userId });
  if (!exists) {
    throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
  }
}

async function createSignedPreKeyDoc(deviceId, signingKeyPublic, signedPreKey) {
  await assertSignedPreKeySignature({ signingKeyPublic, signedPreKey });

  return SignedPreKey.create({
    deviceId,
    keyId: signedPreKey.keyId.trim(),
    publicKey: signedPreKey.publicKey.trim(),
    signature: signedPreKey.signature.trim(),
    status: 'active',
    validFrom: new Date(),
    expiresAt: toFutureDate(SIGNED_PREKEY_TTL_DAYS),
  });
}

async function createOneTimePreKeys(deviceId, oneTimePreKeys) {
  if (!oneTimePreKeys.length) return [];
  return OneTimePreKey.insertMany(
    oneTimePreKeys.map((key) => ({
      deviceId,
      keyId: key.keyId.trim(),
      publicKey: key.publicKey.trim(),
      status: 'available',
      expiresAt: toFutureDate(ONE_TIME_PREKEY_TTL_DAYS),
    })),
    { ordered: true },
  );
}

async function getOwnedDeviceOrThrow(userId, deviceId) {
  const device = await Device.findOne({ userId, deviceId });
  if (!device) {
    throw new AppError('Device not found', 404, 'DEVICE_NOT_FOUND');
  }
  return device;
}

export async function registerDevice({ userId, payload }) {
  const normalized = validateRegisterPayload(payload);
  await assertUserExists(userId);

  const activeDevice = await Device.findOne({ userId, status: 'active' }).lean();
  if (activeDevice) {
    throw new AppError(
      'An active device already exists for this user',
      409,
      'ACTIVE_DEVICE_EXISTS',
    );
  }

  const deviceId = generateOpaqueId('dev_');
  let device = null;
  let signedPreKeyDoc = null;

  try {
    device = await Device.create({
      deviceId,
      userId,
      label: normalized.label,
      platform: normalized.platform,
      protocolVersion: normalized.protocolVersion,
      identityKeyPublic: normalized.identityKeyPublic,
      signingKeyPublic: normalized.signingKeyPublic,
      isPrimary: true,
      status: 'active',
    });

    signedPreKeyDoc = await createSignedPreKeyDoc(
      deviceId,
      normalized.signingKeyPublic,
      normalized.signedPreKey,
    );
    await createOneTimePreKeys(deviceId, normalized.oneTimePreKeys);

    device.currentSignedPreKeyId = signedPreKeyDoc.keyId;
    await device.save();
  } catch (error) {
    if (device?._id) {
      await Device.deleteOne({ _id: device._id }).catch(() => {});
    }
    if (signedPreKeyDoc?._id) {
      await SignedPreKey.deleteOne({ _id: signedPreKeyDoc._id }).catch(() => {});
    }
    await OneTimePreKey.deleteMany({ deviceId }).catch(() => {});
    mapDuplicateKey(error);
  }

  return {
    statusCode: 201,
    message: 'Device registrato',
    data: {
      ...sanitizeDevice(device),
      oneTimePreKeyCount: normalized.oneTimePreKeys.length,
    },
  };
}

export async function listDevices({ userId }) {
  await assertUserExists(userId);
  const devices = await Device.find({ userId }).sort({ createdAt: -1 }).lean();
  return {
    statusCode: 200,
    message: 'Device caricati',
    data: devices.map(sanitizeDevice),
  };
}

export async function revokeDevice({ userId, deviceId }) {
  const device = await getOwnedDeviceOrThrow(userId, deviceId);

  if (device.status === 'revoked') {
    throw new AppError('Device already revoked', 409, 'DEVICE_ALREADY_REVOKED');
  }

  const now = new Date();
  device.status = 'revoked';
  device.isPrimary = false;
  device.revokedAt = now;
  await device.save();

  await Promise.all([
    SignedPreKey.updateMany(
      { deviceId, status: 'active' },
      { $set: { status: 'expired', replacedAt: now } },
    ),
    OneTimePreKey.updateMany(
      { deviceId, status: { $in: ['available', 'reserved'] } },
      { $set: { status: 'expired' }, $unset: { reservedAt: '' } },
    ),
  ]);

  return {
    statusCode: 200,
    message: 'Device revocato',
    data: sanitizeDevice(device),
  };
}

const deviceService = {
  registerDevice,
  listDevices,
  revokeDevice,
  getOwnedDeviceOrThrow,
};

export default deviceService;
