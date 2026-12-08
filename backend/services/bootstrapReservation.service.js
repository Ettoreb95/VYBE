import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import BootstrapReservation from '../models/bootstrapReservation.model.js';
import Device from '../models/device.model.js';
import SignedPreKey from '../models/signedPreKey.model.js';
import OneTimePreKey from '../models/oneTimePreKey.model.js';
import User from '../models/user.model.js';
import {
  E2EE_V2_PROTOCOL,
  RESERVED_PREKEY_TTL_MS,
  assertIdentifier,
  generateOpaqueId,
} from '../utils/e2eeV2.js';

function toObjectId(value, field) {
  if (!mongoose.Types.ObjectId.isValid(String(value))) {
    throw new AppError(`Invalid ${field}`, 400, ErrorCodes.VALIDATION_ERROR, field);
  }
  return new mongoose.Types.ObjectId(String(value));
}

async function ensureUserExists(userId) {
  const exists = await User.exists({ _id: userId });
  if (!exists) {
    throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
  }
}

async function getActiveDeviceOrThrow({ userId, fieldPrefix }) {
  const activeDevice = await Device.findOne({
    userId,
    status: 'active',
    protocolVersion: E2EE_V2_PROTOCOL,
  });
  if (activeDevice) return activeDevice;

  const revokedDevice = await Device.findOne({ userId, status: 'revoked' }).lean();
  if (revokedDevice) {
    throw new AppError('Device revoked', 410, 'DEVICE_REVOKED', `${fieldPrefix}.deviceId`);
  }

  throw new AppError('No active device', 404, 'NO_ACTIVE_DEVICE', `${fieldPrefix}.deviceId`);
}

async function markExpiredReservations() {
  const now = new Date();
  await BootstrapReservation.updateMany(
    { status: 'PENDING', expiresAt: { $lte: now } },
    { $set: { status: 'EXPIRED' } },
  );
}

async function releaseExpiredOneTimePreKeys(deviceId = null) {
  const expiryCutoff = new Date(Date.now() - RESERVED_PREKEY_TTL_MS);
  const filter = {
    status: 'reserved',
    reservedAt: { $lt: expiryCutoff },
  };
  if (deviceId) filter.deviceId = deviceId;

  await OneTimePreKey.updateMany(filter, {
    $set: { status: 'available' },
    $unset: { reservedAt: '' },
  });
}

async function reserveOneTimePreKey(deviceId) {
  await releaseExpiredOneTimePreKeys(deviceId);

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
  );
}

export async function createBootstrapReservation({
  initiatorUserId,
  initiatorDeviceId,
  responderUserId,
  conversationId = null,
}) {
  const initiatorObjectId = toObjectId(initiatorUserId, 'initiatorUserId');
  const responderObjectId = toObjectId(responderUserId, 'responderUserId');
  const normalizedInitiatorDeviceId = assertIdentifier(initiatorDeviceId, 'initiatorDeviceId', 128);

  await ensureUserExists(responderObjectId);
  const initiatorDevice = await Device.findOne({
    userId: initiatorObjectId,
    deviceId: normalizedInitiatorDeviceId,
  });
  if (!initiatorDevice) {
    throw new AppError('Device not found', 404, 'DEVICE_NOT_FOUND', 'initiatorDeviceId');
  }
  if (initiatorDevice.status === 'revoked') {
    throw new AppError('Device revoked', 409, 'DEVICE_REVOKED', 'initiatorDeviceId');
  }
  if (initiatorDevice.protocolVersion !== E2EE_V2_PROTOCOL || initiatorDevice.status !== 'active') {
    throw new AppError('Device not found', 404, 'DEVICE_NOT_FOUND', 'initiatorDeviceId');
  }

  const responderDevice = await getActiveDeviceOrThrow({
    userId: responderObjectId,
    fieldPrefix: 'responder',
  });

  const signedPreKey = await SignedPreKey.findOne({
    deviceId: responderDevice.deviceId,
    status: 'active',
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!signedPreKey) {
    throw new AppError('Prekey bundle unavailable', 503, 'PREKEY_BUNDLE_UNAVAILABLE');
  }

  const oneTimePreKey = await reserveOneTimePreKey(responderDevice.deviceId);
  if (!oneTimePreKey) {
    throw new AppError('Prekey bundle unavailable', 503, 'PREKEY_BUNDLE_UNAVAILABLE');
  }

  const reservationId = generateOpaqueId('res_');
  const expiresAt = new Date(Date.now() + RESERVED_PREKEY_TTL_MS);
  let reservation;

  try {
    reservation = await BootstrapReservation.create({
      reservationId,
      initiatorUserId: initiatorObjectId,
      initiatorDeviceId: normalizedInitiatorDeviceId,
      responderUserId: responderObjectId,
      responderDeviceId: responderDevice.deviceId,
      signedPreKeyId: signedPreKey.keyId,
      oneTimePreKeyId: oneTimePreKey.keyId,
      conversationId: conversationId ? toObjectId(conversationId, 'conversationId') : undefined,
      status: 'PENDING',
      expiresAt,
    });
  } catch (error) {
    await OneTimePreKey.updateOne(
      { _id: oneTimePreKey._id, status: 'reserved' },
      { $set: { status: 'available' }, $unset: { reservedAt: '' } },
    ).catch(() => {});
    throw error;
  }

  return {
    statusCode: 200,
    message: 'Prekey bundle disponibile',
    data: {
      userId: String(responderDevice.userId),
      deviceId: responderDevice.deviceId,
      bootstrapReservationId: reservation.reservationId,
      identityKeyPublic: responderDevice.identityKeyPublic,
      signingKeyPublic: responderDevice.signingKeyPublic,
      signedPreKey: {
        keyId: signedPreKey.keyId,
        publicKey: signedPreKey.publicKey,
        signature: signedPreKey.signature,
      },
      oneTimePreKey: {
        keyId: oneTimePreKey.keyId,
        publicKey: oneTimePreKey.publicKey,
      },
      protocolVersion: E2EE_V2_PROTOCOL,
      reservation: {
        reservationId: reservation.reservationId,
        initiatorUserId: String(reservation.initiatorUserId),
        initiatorDeviceId: reservation.initiatorDeviceId,
        responderUserId: String(reservation.responderUserId),
        responderDeviceId: reservation.responderDeviceId,
        signedPreKeyId: reservation.signedPreKeyId,
        oneTimePreKeyId: reservation.oneTimePreKeyId,
        conversationId: reservation.conversationId ? String(reservation.conversationId) : null,
        expiresAt: reservation.expiresAt,
      },
    },
  };
}

export async function consumeBootstrapReservation({
  reservationId,
  initiatorUserId,
  initiatorDeviceId,
  responderUserId,
  responderDeviceId,
  signedPreKeyId,
  oneTimePreKeyId,
  conversationId,
}) {
  await markExpiredReservations();

  const now = new Date();
  const initiatorObjectId = toObjectId(initiatorUserId, 'initiatorUserId');
  const responderObjectId = toObjectId(responderUserId, 'responderUserId');
  const conversationObjectId = toObjectId(conversationId, 'conversationId');
  const normalizedReservationId = assertIdentifier(reservationId, 'bootstrapReservationId', 128);
  const normalizedInitiatorDeviceId = assertIdentifier(initiatorDeviceId, 'senderDeviceId', 128);
  const normalizedResponderDeviceId = assertIdentifier(responderDeviceId, 'recipientDeviceId', 128);
  const normalizedSignedPreKeyId = assertIdentifier(signedPreKeyId, 'usedSignedPreKeyId', 128);
  const normalizedOneTimePreKeyId = assertIdentifier(oneTimePreKeyId, 'usedOneTimePreKeyId', 128);

  const reservation = await BootstrapReservation.findOneAndUpdate(
    {
      reservationId: normalizedReservationId,
      status: 'PENDING',
      expiresAt: { $gt: now },
      initiatorUserId: initiatorObjectId,
      initiatorDeviceId: normalizedInitiatorDeviceId,
      responderUserId: responderObjectId,
      responderDeviceId: normalizedResponderDeviceId,
      signedPreKeyId: normalizedSignedPreKeyId,
      oneTimePreKeyId: normalizedOneTimePreKeyId,
      $or: [{ conversationId: conversationObjectId }, { conversationId: { $exists: false } }],
    },
    {
      $set: {
        status: 'CONSUMED',
        consumedAt: now,
        conversationId: conversationObjectId,
      },
    },
    { new: true },
  );

  if (!reservation) {
    throw new AppError('Bootstrap reservation invalid', 409, 'BOOTSTRAP_RESERVATION_INVALID');
  }

  const consumedPreKey = await OneTimePreKey.findOneAndUpdate(
    {
      deviceId: normalizedResponderDeviceId,
      keyId: normalizedOneTimePreKeyId,
      status: 'reserved',
    },
    {
      $set: {
        status: 'consumed',
        consumedAt: now,
      },
    },
    { new: true },
  );

  if (!consumedPreKey) {
    throw new AppError('Bootstrap reservation invalid', 409, 'BOOTSTRAP_RESERVATION_INVALID');
  }

  return reservation;
}

export async function expireBootstrapReservation({ reservationId }) {
  const normalizedReservationId = assertIdentifier(reservationId, 'reservationId', 128);
  const updated = await BootstrapReservation.findOneAndUpdate(
    { reservationId: normalizedReservationId, status: 'PENDING' },
    { $set: { status: 'EXPIRED' } },
    { new: true },
  );
  return updated;
}

const bootstrapReservationService = {
  createBootstrapReservation,
  consumeBootstrapReservation,
  expireBootstrapReservation,
  releaseExpiredOneTimePreKeys,
  markExpiredReservations,
};

export default bootstrapReservationService;
