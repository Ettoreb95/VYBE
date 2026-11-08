import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import User from '../models/user.model.js';
import Device from '../models/device.model.js';
import SignedPreKey from '../models/signedPreKey.model.js';
import OneTimePreKey from '../models/oneTimePreKey.model.js';
import deviceService from './device.service.js';
import {
  E2EE_V2_PROTOCOL,
  ONE_TIME_PREKEY_TTL_DAYS,
  RESERVED_PREKEY_TTL_MS,
  SIGNED_PREKEY_TTL_DAYS,
  assertBase64Url,
  assertIdentifier,
  assertNoForbiddenFields,
  assertSignedPreKeySignature,
  toFutureDate,
} from '../utils/e2eeV2.js';

function mapDuplicateKey(error) {
  if (error?.code === 11000) {
    throw new AppError('Duplicate prekey id', 409, 'PREKEY_KEYID_REUSED');
  }
  throw error;
}

function validateRotatePayload(payload = {}) {
  assertNoForbiddenFields(payload);

  const hasSignedPreKey = Boolean(payload.signedPreKey);
  const hasOneTimePreKeys =
    Array.isArray(payload.oneTimePreKeys) && payload.oneTimePreKeys.length > 0;

  if (!hasSignedPreKey && !hasOneTimePreKeys) {
    throw new AppError(
      'At least one signedPreKey or oneTimePreKeys entry is required',
      400,
      ErrorCodes.VALIDATION_ERROR,
    );
  }

  if (hasSignedPreKey) {
    assertIdentifier(payload.signedPreKey.keyId, 'signedPreKey.keyId', 128);
    assertBase64Url(payload.signedPreKey.publicKey, 'signedPreKey.publicKey');
    assertBase64Url(payload.signedPreKey.signature, 'signedPreKey.signature');
  }

  const oneTimePreKeys = Array.isArray(payload.oneTimePreKeys) ? payload.oneTimePreKeys : [];
  const seen = new Set();
  for (const [index, entry] of oneTimePreKeys.entries()) {
    const keyId = assertIdentifier(entry?.keyId, `oneTimePreKeys[${index}].keyId`, 128);
    if (seen.has(keyId)) {
      throw new AppError(
        'Duplicate one-time prekey keyId in payload',
        400,
        ErrorCodes.VALIDATION_ERROR,
        `oneTimePreKeys[${index}].keyId`,
      );
    }
    seen.add(keyId);
    assertBase64Url(entry?.publicKey, `oneTimePreKeys[${index}].publicKey`);
  }

  return {
    signedPreKey: hasSignedPreKey ? payload.signedPreKey : null,
    oneTimePreKeys,
  };
}

async function getActiveDeviceForUser(targetUserId) {
  const activeDevice = await Device.findOne({
    userId: targetUserId,
    status: 'active',
    protocolVersion: E2EE_V2_PROTOCOL,
  }).lean();

  if (activeDevice) return activeDevice;

  const revokedDevice = await Device.findOne({ userId: targetUserId, status: 'revoked' }).lean();
  if (revokedDevice) {
    throw new AppError('Device revoked', 410, 'DEVICE_REVOKED');
  }

  throw new AppError('No active device', 404, 'NO_ACTIVE_DEVICE');
}

async function reserveAvailableOneTimePreKey(deviceId) {
  const expiryCutoff = new Date(Date.now() - RESERVED_PREKEY_TTL_MS);
  await OneTimePreKey.updateMany(
    { deviceId, status: 'reserved', reservedAt: { $lt: expiryCutoff } },
    { $set: { status: 'available' }, $unset: { reservedAt: '' } },
  );

  return OneTimePreKey.findOneAndUpdate(
    {
      deviceId,
      status: 'available',
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        status: 'reserved',
        reservedAt: new Date(),
      },
    },
    {
      sort: { createdAt: 1 },
      new: true,
    },
  ).lean();
}

export async function rotatePreKeys({ userId, deviceId, payload }) {
  const device = await deviceService.getOwnedDeviceOrThrow(userId, deviceId);
  if (device.status === 'revoked') {
    throw new AppError('Device revoked', 409, 'DEVICE_REVOKED');
  }

  const normalized = validateRotatePayload(payload);
  try {
    if (normalized.signedPreKey) {
      await assertSignedPreKeySignature({
        signingKeyPublic: device.signingKeyPublic,
        signedPreKey: normalized.signedPreKey,
      });

      const now = new Date();
      await SignedPreKey.updateMany(
        { deviceId, status: 'active' },
        { $set: { status: 'replaced', replacedAt: now } },
      );

      const createdSignedPreKey = await SignedPreKey.create({
        deviceId,
        keyId: normalized.signedPreKey.keyId.trim(),
        publicKey: normalized.signedPreKey.publicKey.trim(),
        signature: normalized.signedPreKey.signature.trim(),
        status: 'active',
        validFrom: now,
        expiresAt: toFutureDate(SIGNED_PREKEY_TTL_DAYS),
      });

      device.currentSignedPreKeyId = createdSignedPreKey.keyId;
      await device.save();
    }

    if (normalized.oneTimePreKeys.length > 0) {
      await OneTimePreKey.insertMany(
        normalized.oneTimePreKeys.map((key) => ({
          deviceId,
          keyId: key.keyId.trim(),
          publicKey: key.publicKey.trim(),
          status: 'available',
          expiresAt: toFutureDate(ONE_TIME_PREKEY_TTL_DAYS),
        })),
        { ordered: true },
      );
    }
  } catch (error) {
    mapDuplicateKey(error);
  }

  return {
    statusCode: 200,
    message: 'Prekeys aggiornate',
    data: {
      deviceId,
      currentSignedPreKeyId: device.currentSignedPreKeyId,
      oneTimePreKeyCount: await OneTimePreKey.countDocuments({
        deviceId,
        status: { $in: ['available', 'reserved'] },
      }),
    },
  };
}

export async function getPrekeyBundle({ userId }) {
  const userExists = await User.exists({ _id: userId });
  if (!userExists) {
    throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
  }

  const device = await getActiveDeviceForUser(userId);
  const signedPreKey = await SignedPreKey.findOne({
    deviceId: device.deviceId,
    status: 'active',
    expiresAt: { $gt: new Date() },
  }).lean();

  if (!signedPreKey) {
    throw new AppError('Prekey bundle unavailable', 503, 'PREKEY_BUNDLE_UNAVAILABLE');
  }

  const oneTimePreKey = await reserveAvailableOneTimePreKey(device.deviceId);
  if (!oneTimePreKey) {
    throw new AppError('Prekey bundle unavailable', 503, 'PREKEY_BUNDLE_UNAVAILABLE');
  }

  return {
    statusCode: 200,
    message: 'Prekey bundle disponibile',
    data: {
      userId: String(device.userId),
      deviceId: device.deviceId,
      identityKeyPublic: device.identityKeyPublic,
      signingKeyPublic: device.signingKeyPublic,
      signedPreKey: {
        keyId: signedPreKey.keyId,
        publicKey: signedPreKey.publicKey,
        signature: signedPreKey.signature,
      },
      oneTimePreKey: oneTimePreKey
        ? {
            keyId: oneTimePreKey.keyId,
            publicKey: oneTimePreKey.publicKey,
          }
        : null,
      protocolVersion: E2EE_V2_PROTOCOL,
    },
  };
}

export async function consumeOneTimePreKey({ deviceId, keyId, ownerUserId = null }) {
  assertIdentifier(deviceId, 'deviceId', 128);
  assertIdentifier(keyId, 'keyId', 128);

  const deviceQuery = ownerUserId ? { deviceId, userId: ownerUserId } : { deviceId };
  const device = await Device.findOne(deviceQuery);
  if (!device) {
    throw new AppError('Device not found', 404, 'DEVICE_NOT_FOUND');
  }
  if (device.status === 'revoked') {
    throw new AppError('Device revoked', 409, 'DEVICE_REVOKED');
  }

  const preKey = await OneTimePreKey.findOne({ deviceId, keyId });
  if (!preKey) {
    throw new AppError('Prekey not found', 404, 'PREKEY_NOT_FOUND');
  }
  if (preKey.status === 'consumed') {
    throw new AppError('Prekey already consumed', 409, 'PREKEY_ALREADY_CONSUMED');
  }
  if (preKey.status === 'expired') {
    throw new AppError('Prekey expired', 409, 'PREKEY_EXPIRED');
  }

  preKey.status = 'consumed';
  preKey.consumedAt = new Date();
  preKey.reservedAt = preKey.reservedAt || new Date();
  await preKey.save();

  return {
    statusCode: 200,
    message: 'Prekey consumata',
    data: {
      deviceId,
      keyId,
      status: preKey.status,
      consumedAt: preKey.consumedAt,
    },
  };
}

const prekeyService = {
  rotatePreKeys,
  getPrekeyBundle,
  consumeOneTimePreKey,
};

export default prekeyService;
