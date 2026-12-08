import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import Conversation from '../models/conversation.model.js';
import Message from '../models/message.model.js';
import Device from '../models/device.model.js';
import User from '../models/user.model.js';
import bootstrapReservationService from './bootstrapReservation.service.js';
import { emitToUserRoom } from '../socketHandlers/presenceHandler.js';
import {
  E2EE_V2_PROTOCOL,
  assertBase64Url,
  assertIdentifier,
  assertNoForbiddenFields,
  assertPositiveInteger,
} from '../utils/e2eeV2.js';

const E2EE_MESSAGE_FIELDS = [
  'protocolVersion',
  'messageType',
  'clientMessageId',
  'conversationId',
  'senderUserId',
  'senderDeviceId',
  'recipientUserId',
  'recipientDeviceId',
  'ciphertext',
  'iv',
  'authTag',
  'ephemeralPublicKey',
  'messageIndex',
  'previousChainLength',
  'bootstrapReservationId',
  'usedSignedPreKeyId',
  'usedOneTimePreKeyId',
];

function toObjectId(value, field) {
  if (!mongoose.Types.ObjectId.isValid(String(value))) {
    throw new AppError(`Invalid ${field}`, 400, ErrorCodes.VALIDATION_ERROR, field);
  }
  return new mongoose.Types.ObjectId(String(value));
}

function parseMessageCursor(cursor) {
  if (!cursor || typeof cursor !== 'string') return null;

  const sepIndex = cursor.lastIndexOf('_');
  const hasId = sepIndex > 0;
  const rawDate = hasId ? cursor.slice(0, sepIndex) : cursor;
  const rawId = hasId ? cursor.slice(sepIndex + 1) : null;
  const createdAt = new Date(rawDate);

  if (Number.isNaN(createdAt.getTime())) return null;
  if (rawId) {
    if (!mongoose.isValidObjectId(rawId)) return null;
    return { createdAt, id: new mongoose.Types.ObjectId(rawId) };
  }

  return { createdAt, id: null };
}

function getParticipantDevice(conversation, userId) {
  const devices = conversation?.participantDevices;
  if (!devices) return null;
  if (typeof devices.get === 'function') {
    return devices.get(String(userId)) || null;
  }
  return devices[String(userId)] || null;
}

function serializeE2eeMessage(message) {
  return {
    _id: message._id,
    protocolVersion: message.protocolVersion,
    messageType: message.messageType,
    clientMessageId: message.clientMessageId,
    conversationId: String(message.conversationId),
    senderUserId: message.senderUserId,
    senderDeviceId: message.senderDeviceId,
    recipientUserId: message.recipientUserId,
    recipientDeviceId: message.recipientDeviceId,
    ciphertext: message.ciphertext,
    iv: message.iv,
    authTag: message.authTag,
    ephemeralPublicKey: message.ephemeralPublicKey,
    messageIndex: message.messageIndex,
    previousChainLength: message.previousChainLength,
    bootstrapReservationId: message.bootstrapReservationId ?? null,
    usedSignedPreKeyId: message.usedSignedPreKeyId ?? null,
    usedOneTimePreKeyId: message.usedOneTimePreKeyId ?? null,
    deliveredTo: Array.isArray(message.deliveredTo) ? message.deliveredTo : [],
    readBy: Array.isArray(message.readBy) ? message.readBy : [],
    createdAt: message.createdAt,
    updatedAt: message.updatedAt,
  };
}

async function getOwnedActiveDeviceOrThrow(userId, deviceId, field = 'senderDeviceId') {
  const normalizedDeviceId = assertIdentifier(deviceId, field, 128);
  const device = await Device.findOne({
    userId: toObjectId(userId, 'userId'),
    deviceId: normalizedDeviceId,
  });
  if (!device) {
    throw new AppError('Device not found', 404, 'DEVICE_NOT_FOUND', field);
  }
  if (device.status === 'revoked') {
    throw new AppError('Device revoked', 409, 'DEVICE_REVOKED', field);
  }
  if (device.protocolVersion !== E2EE_V2_PROTOCOL) {
    throw new AppError('Invalid protocol version', 400, ErrorCodes.VALIDATION_ERROR, field);
  }
  return device;
}

async function getActiveRecipientDeviceOrThrow(userId, deviceId, field = 'recipientDeviceId') {
  const normalizedDeviceId = assertIdentifier(deviceId, field, 128);
  const device = await Device.findOne({
    userId: toObjectId(userId, 'recipientUserId'),
    deviceId: normalizedDeviceId,
  });
  if (!device) {
    throw new AppError('Device not found', 404, 'DEVICE_NOT_FOUND', field);
  }
  if (device.status === 'revoked') {
    throw new AppError('Recipient device revoked', 409, 'RECIPIENT_DEVICE_REVOKED', field);
  }
  if (device.protocolVersion !== E2EE_V2_PROTOCOL) {
    throw new AppError('Invalid protocol version', 400, ErrorCodes.VALIDATION_ERROR, field);
  }
  return device;
}

async function getE2eeConversationForParticipant({ conversationId, userId }) {
  const conversation = await Conversation.findOne({
    _id: toObjectId(conversationId, 'conversationId'),
    protocolVersion: E2EE_V2_PROTOCOL,
    participants: toObjectId(userId, 'userId'),
  });

  if (!conversation) {
    throw new AppError('Conversation not found', 404, ErrorCodes.NOT_FOUND);
  }

  return conversation;
}

function assertFlatEnvelopeShape(payload) {
  const keys = Object.keys(payload || {});
  const unexpectedKey = keys.find((key) => !E2EE_MESSAGE_FIELDS.includes(key));
  if (unexpectedKey) {
    throw new AppError(
      `Invalid E2EE envelope field: ${unexpectedKey}`,
      400,
      ErrorCodes.VALIDATION_ERROR,
      unexpectedKey,
    );
  }
}

function validateCommonEnvelopeFields(payload = {}) {
  assertNoForbiddenFields(payload);
  assertFlatEnvelopeShape(payload);

  if (payload.text != null) {
    throw new AppError('text is forbidden for E2EE_V2', 400, ErrorCodes.VALIDATION_ERROR, 'text');
  }

  const protocolVersion = payload.protocolVersion || E2EE_V2_PROTOCOL;
  if (protocolVersion !== E2EE_V2_PROTOCOL) {
    throw new AppError(
      'Invalid protocolVersion',
      400,
      ErrorCodes.VALIDATION_ERROR,
      'protocolVersion',
    );
  }

  const messageType = payload.messageType;
  if (!['prekey_message', 'ratchet_message'].includes(messageType)) {
    throw new AppError('Invalid messageType', 400, ErrorCodes.VALIDATION_ERROR, 'messageType');
  }

  return {
    protocolVersion,
    messageType,
    clientMessageId: assertIdentifier(payload.clientMessageId, 'clientMessageId', 128),
    conversationId: String(toObjectId(payload.conversationId, 'conversationId')),
    senderUserId: String(toObjectId(payload.senderUserId, 'senderUserId')),
    senderDeviceId: assertIdentifier(payload.senderDeviceId, 'senderDeviceId', 128),
    recipientUserId: String(toObjectId(payload.recipientUserId, 'recipientUserId')),
    recipientDeviceId: assertIdentifier(payload.recipientDeviceId, 'recipientDeviceId', 128),
    ciphertext: assertBase64Url(payload.ciphertext, 'ciphertext', 16),
    iv: assertBase64Url(payload.iv, 'iv', 12),
    authTag: assertBase64Url(payload.authTag, 'authTag', 16),
    ephemeralPublicKey: assertBase64Url(payload.ephemeralPublicKey, 'ephemeralPublicKey', 16),
    messageIndex: assertPositiveInteger(payload.messageIndex, 'messageIndex'),
    previousChainLength: assertPositiveInteger(payload.previousChainLength, 'previousChainLength'),
  };
}

function normalizeEnvelope(payload = {}) {
  const common = validateCommonEnvelopeFields(payload);

  if (common.messageType === 'prekey_message') {
    if (common.messageIndex !== 0) {
      throw new AppError(
        'prekey_message must start from messageIndex 0',
        400,
        ErrorCodes.VALIDATION_ERROR,
        'messageIndex',
      );
    }

    return {
      ...common,
      bootstrapReservationId: assertIdentifier(
        payload.bootstrapReservationId,
        'bootstrapReservationId',
        128,
      ),
      usedSignedPreKeyId: assertIdentifier(payload.usedSignedPreKeyId, 'usedSignedPreKeyId', 128),
      usedOneTimePreKeyId: assertIdentifier(
        payload.usedOneTimePreKeyId,
        'usedOneTimePreKeyId',
        128,
      ),
    };
  }

  const ratchetBootstrapFields = [
    ['bootstrapReservationId', payload.bootstrapReservationId],
    ['usedSignedPreKeyId', payload.usedSignedPreKeyId],
    ['usedOneTimePreKeyId', payload.usedOneTimePreKeyId],
  ];

  const invalidRatchetField = ratchetBootstrapFields.find(
    ([, value]) => value != null && value !== '',
  );
  if (invalidRatchetField) {
    throw new AppError(
      `${invalidRatchetField[0]} is forbidden for ratchet_message`,
      400,
      ErrorCodes.VALIDATION_ERROR,
      invalidRatchetField[0],
    );
  }

  return {
    ...common,
    bootstrapReservationId: null,
    usedSignedPreKeyId: null,
    usedOneTimePreKeyId: null,
  };
}

function envelopeMatchesMessageDoc(message, envelope) {
  return (
    message.protocolVersion === envelope.protocolVersion &&
    message.messageType === envelope.messageType &&
    message.clientMessageId === envelope.clientMessageId &&
    String(message.conversationId) === envelope.conversationId &&
    message.senderUserId === envelope.senderUserId &&
    message.senderDeviceId === envelope.senderDeviceId &&
    message.recipientUserId === envelope.recipientUserId &&
    message.recipientDeviceId === envelope.recipientDeviceId &&
    message.ciphertext === envelope.ciphertext &&
    message.iv === envelope.iv &&
    message.authTag === envelope.authTag &&
    message.ephemeralPublicKey === envelope.ephemeralPublicKey &&
    Number(message.messageIndex) === Number(envelope.messageIndex) &&
    Number(message.previousChainLength) === Number(envelope.previousChainLength) &&
    (message.bootstrapReservationId ?? null) === (envelope.bootstrapReservationId ?? null) &&
    (message.usedSignedPreKeyId ?? null) === (envelope.usedSignedPreKeyId ?? null) &&
    (message.usedOneTimePreKeyId ?? null) === (envelope.usedOneTimePreKeyId ?? null)
  );
}

async function ensureConversationBinding(conversation, envelope, authenticatedUserId) {
  if (String(authenticatedUserId) !== envelope.senderUserId) {
    throw new AppError('Forbidden', 403, ErrorCodes.FORBIDDEN);
  }

  const participants = (conversation.participants || []).map((id) => String(id));
  if (
    !participants.includes(envelope.senderUserId) ||
    !participants.includes(envelope.recipientUserId)
  ) {
    throw new AppError('Conversation not found', 404, ErrorCodes.NOT_FOUND);
  }

  const expectedSenderDeviceId = getParticipantDevice(conversation, envelope.senderUserId);
  const expectedRecipientDeviceId = getParticipantDevice(conversation, envelope.recipientUserId);
  if (expectedSenderDeviceId !== envelope.senderDeviceId) {
    throw new AppError('Device binding mismatch', 409, 'INVALID_E2EE_ENVELOPE', 'senderDeviceId');
  }
  if (expectedRecipientDeviceId !== envelope.recipientDeviceId) {
    throw new AppError(
      'Recipient device revoked',
      409,
      'RECIPIENT_DEVICE_REVOKED',
      'recipientDeviceId',
    );
  }

  if (conversation.sessionState === 'REVOKED') {
    throw new AppError('Conversation revoked', 409, 'DEVICE_REVOKED');
  }
}

export async function createE2eeConversation({ initiatorUserId, responderUserId, senderDeviceId }) {
  const initiatorObjectId = toObjectId(initiatorUserId, 'initiatorUserId');
  const responderObjectId = toObjectId(responderUserId, 'responderUserId');

  if (String(initiatorObjectId) === String(responderObjectId)) {
    throw new AppError('Invalid userId', 400, ErrorCodes.VALIDATION_ERROR, 'userId');
  }

  const responderExists = await User.exists({ _id: responderObjectId });
  if (!responderExists) {
    throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
  }

  const initiatorDevice = await getOwnedActiveDeviceOrThrow(
    initiatorObjectId,
    senderDeviceId,
    'senderDeviceId',
  );
  const responderDevice = await Device.findOne({
    userId: responderObjectId,
    status: 'active',
    protocolVersion: E2EE_V2_PROTOCOL,
  });

  if (!responderDevice) {
    const revokedResponderDevice = await Device.findOne({
      userId: responderObjectId,
      status: 'revoked',
    }).lean();
    if (revokedResponderDevice) {
      throw new AppError('Recipient device revoked', 409, 'RECIPIENT_DEVICE_REVOKED');
    }
    throw new AppError('No active device', 404, 'NO_ACTIVE_DEVICE');
  }

  const participants = [String(initiatorObjectId), String(responderObjectId)].sort();
  const participantsKey = participants.join(':');
  const existing = await Conversation.findOne({
    protocolVersion: E2EE_V2_PROTOCOL,
    participantsKey,
    initiatorUserId: initiatorObjectId,
    initiatorDeviceId: initiatorDevice.deviceId,
    responderUserId: responderObjectId,
    responderDeviceId: responderDevice.deviceId,
    sessionState: { $in: ['PENDING', 'ACTIVE'] },
  });

  if (existing) {
    return {
      statusCode: 200,
      message: 'Conversazione pronta',
      data: existing,
    };
  }

  const conversation = await Conversation.create({
    participants: [initiatorObjectId, responderObjectId],
    participantsKey,
    protocolVersion: E2EE_V2_PROTOCOL,
    participantDevices: {
      [String(initiatorObjectId)]: initiatorDevice.deviceId,
      [String(responderObjectId)]: responderDevice.deviceId,
    },
    initiatorUserId: initiatorObjectId,
    initiatorDeviceId: initiatorDevice.deviceId,
    responderUserId: responderObjectId,
    responderDeviceId: responderDevice.deviceId,
    sessionState: 'PENDING',
  });

  return {
    statusCode: 200,
    message: 'Conversazione pronta',
    data: conversation,
  };
}

export async function getE2eePrekeyBundle({
  initiatorUserId,
  initiatorDeviceId,
  responderUserId,
  conversationId = null,
}) {
  const result = await bootstrapReservationService.createBootstrapReservation({
    initiatorUserId,
    initiatorDeviceId,
    responderUserId,
    conversationId,
  });

  return result;
}

export async function sendE2eeMessage({ authenticatedUserId, conversationId, payload, io }) {
  const envelope = normalizeEnvelope({
    ...(payload || {}),
    conversationId: payload?.conversationId || conversationId,
  });
  const conversation = await getE2eeConversationForParticipant({
    conversationId: envelope.conversationId,
    userId: authenticatedUserId,
  });

  await ensureConversationBinding(conversation, envelope, authenticatedUserId);
  await getOwnedActiveDeviceOrThrow(envelope.senderUserId, envelope.senderDeviceId);
  await getActiveRecipientDeviceOrThrow(envelope.recipientUserId, envelope.recipientDeviceId);

  if (conversation.sessionState !== 'ACTIVE' && envelope.messageType === 'ratchet_message') {
    throw new AppError(
      'Conversation bootstrap not completed',
      409,
      'INVALID_E2EE_ENVELOPE',
      'messageType',
    );
  }

  const existingByClientMessageId = await Message.findOne({
    conversationId: conversation._id,
    protocolVersion: E2EE_V2_PROTOCOL,
    clientMessageId: envelope.clientMessageId,
  });
  if (existingByClientMessageId) {
    if (!envelopeMatchesMessageDoc(existingByClientMessageId, envelope)) {
      throw new AppError('Message replay conflict', 409, 'MESSAGE_REPLAY_CONFLICT');
    }

    return {
      statusCode: 200,
      message: 'Messaggio gia persistito',
      data: {
        messageId: existingByClientMessageId._id,
        protocolVersion: E2EE_V2_PROTOCOL,
        messageType: existingByClientMessageId.messageType,
        clientMessageId: existingByClientMessageId.clientMessageId,
        createdAt: existingByClientMessageId.createdAt,
        replayed: true,
      },
    };
  }

  const existingByRatchetKey = await Message.findOne({
    conversationId: conversation._id,
    protocolVersion: E2EE_V2_PROTOCOL,
    senderDeviceId: envelope.senderDeviceId,
    ephemeralPublicKey: envelope.ephemeralPublicKey,
    messageIndex: envelope.messageIndex,
  });
  if (existingByRatchetKey) {
    if (!envelopeMatchesMessageDoc(existingByRatchetKey, envelope)) {
      throw new AppError('Message replay conflict', 409, 'MESSAGE_REPLAY_CONFLICT');
    }

    return {
      statusCode: 200,
      message: 'Messaggio gia persistito',
      data: {
        messageId: existingByRatchetKey._id,
        protocolVersion: E2EE_V2_PROTOCOL,
        messageType: existingByRatchetKey.messageType,
        clientMessageId: existingByRatchetKey.clientMessageId,
        createdAt: existingByRatchetKey.createdAt,
        replayed: true,
      },
    };
  }

  if (envelope.messageType === 'prekey_message') {
    await bootstrapReservationService.consumeBootstrapReservation({
      reservationId: envelope.bootstrapReservationId,
      initiatorUserId: envelope.senderUserId,
      initiatorDeviceId: envelope.senderDeviceId,
      responderUserId: envelope.recipientUserId,
      responderDeviceId: envelope.recipientDeviceId,
      signedPreKeyId: envelope.usedSignedPreKeyId,
      oneTimePreKeyId: envelope.usedOneTimePreKeyId,
      conversationId: envelope.conversationId,
    });
  }

  const createdAt = new Date();
  const message = await Message.create({
    conversationId: conversation._id,
    sender: toObjectId(envelope.senderUserId, 'senderUserId'),
    protocolVersion: E2EE_V2_PROTOCOL,
    clientMessageId: envelope.clientMessageId,
    senderUserId: envelope.senderUserId,
    senderDeviceId: envelope.senderDeviceId,
    recipientUserId: envelope.recipientUserId,
    recipientDeviceId: envelope.recipientDeviceId,
    messageType: envelope.messageType,
    ciphertext: envelope.ciphertext,
    iv: envelope.iv,
    authTag: envelope.authTag,
    ephemeralPublicKey: envelope.ephemeralPublicKey,
    messageIndex: envelope.messageIndex,
    previousChainLength: envelope.previousChainLength,
    bootstrapReservationId: envelope.bootstrapReservationId ?? undefined,
    usedSignedPreKeyId: envelope.usedSignedPreKeyId ?? undefined,
    usedOneTimePreKeyId: envelope.usedOneTimePreKeyId ?? undefined,
    deliveredTo: [],
    readBy: [{ user: toObjectId(envelope.senderUserId, 'senderUserId'), readAt: createdAt }],
    createdAt,
    updatedAt: createdAt,
  });

  await Conversation.updateOne(
    { _id: conversation._id },
    {
      $set: {
        lastMessage: message._id,
        updatedAt: createdAt,
        ...(conversation.sessionState === 'PENDING' && envelope.messageType === 'prekey_message'
          ? { sessionState: 'ACTIVE' }
          : {}),
      },
    },
  );

  const realtimePayload = {
    ...serializeE2eeMessage(message),
    messageId: message._id,
    serverReceivedAt: message.createdAt,
  };
  emitToUserRoom(io, envelope.recipientUserId, 'e2ee:message:new', realtimePayload);

  return {
    statusCode: 201,
    message: 'Messaggio accodato',
    data: {
      messageId: message._id,
      protocolVersion: E2EE_V2_PROTOCOL,
      messageType: message.messageType,
      clientMessageId: message.clientMessageId,
      createdAt: message.createdAt,
      replayed: false,
    },
  };
}

export async function getE2eeMessages({ authenticatedUserId, conversationId, cursor = null }) {
  const conversation = await getE2eeConversationForParticipant({
    conversationId,
    userId: authenticatedUserId,
  });

  await Message.updateMany(
    {
      conversationId: conversation._id,
      protocolVersion: E2EE_V2_PROTOCOL,
      sender: { $ne: toObjectId(authenticatedUserId, 'userId') },
      'deliveredTo.user': { $ne: toObjectId(authenticatedUserId, 'userId') },
      deletedAt: { $exists: false },
    },
    {
      $addToSet: {
        deliveredTo: {
          user: toObjectId(authenticatedUserId, 'userId'),
          deliveredAt: new Date(),
        },
      },
    },
  );

  const limit = 50;
  const query = {
    conversationId: conversation._id,
    protocolVersion: E2EE_V2_PROTOCOL,
    deletedAt: { $exists: false },
  };
  const parsedCursor = parseMessageCursor(cursor);
  if (parsedCursor) {
    query.$or = parsedCursor.id
      ? [
          { createdAt: { $lt: parsedCursor.createdAt } },
          { createdAt: parsedCursor.createdAt, _id: { $lt: parsedCursor.id } },
        ]
      : [{ createdAt: { $lt: parsedCursor.createdAt } }];
  }

  const messages = await Message.find(query).sort({ createdAt: -1, _id: -1 }).limit(limit);
  const hasMore = messages.length === limit;
  const lastMessage = messages[messages.length - 1];
  const nextCursor =
    hasMore && lastMessage
      ? `${new Date(lastMessage.createdAt).toISOString()}_${String(lastMessage._id)}`
      : null;

  return {
    statusCode: 200,
    message: 'Messaggi caricati',
    data: {
      messages: messages.map(serializeE2eeMessage),
      nextCursor,
      protocolVersion: E2EE_V2_PROTOCOL,
    },
  };
}

export async function deleteE2eeMessage({ authenticatedUserId, conversationId, messageId }) {
  await getE2eeConversationForParticipant({ conversationId, userId: authenticatedUserId });

  const message = await Message.findOne({
    _id: toObjectId(messageId, 'messageId'),
    conversationId: toObjectId(conversationId, 'conversationId'),
    protocolVersion: E2EE_V2_PROTOCOL,
  });

  if (!message) {
    throw new AppError('Message not found', 404, ErrorCodes.NOT_FOUND);
  }

  if (String(message.senderUserId || message.sender) !== String(authenticatedUserId)) {
    throw new AppError('Forbidden', 403, ErrorCodes.FORBIDDEN);
  }

  if (!message.deletedAt) {
    await Message.updateOne(
      { _id: message._id, deletedAt: { $exists: false } },
      {
        $set: {
          deletedAt: new Date(),
          deletedBy: String(authenticatedUserId),
        },
      },
    );
  }

  return {
    statusCode: 200,
    message: 'Messaggio eliminato',
    data: null,
  };
}

const e2eeMessageService = {
  createE2eeConversation,
  getE2eePrekeyBundle,
  sendE2eeMessage,
  getE2eeMessages,
  deleteE2eeMessage,
};

export default e2eeMessageService;
