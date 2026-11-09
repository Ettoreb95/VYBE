import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import mongoose from 'mongoose';
import Device from '../models/device.model.js';
import SignedPreKey from '../models/signedPreKey.model.js';
import OneTimePreKey from '../models/oneTimePreKey.model.js';
import BootstrapReservation from '../models/bootstrapReservation.model.js';
import Conversation from '../models/conversation.model.js';
import Message from '../models/message.model.js';
import {
  createE2eeConversation,
  deleteE2eeMessage,
  getE2eeMessages,
  getE2eePrekeyBundle,
  sendE2eeMessage,
} from '../services/e2eeMessage.service.js';

function b64(value) {
  return Buffer.from(String(value)).toString('base64url');
}

async function seedActiveDevice(userId, deviceId, { oneTimeCount = 2, status = 'active' } = {}) {
  await Device.create({
    deviceId,
    userId: new mongoose.Types.ObjectId(String(userId)),
    label: deviceId,
    platform: 'web',
    protocolVersion: 'E2EE_V2',
    identityKeyPublic: b64(`${deviceId}-ik`),
    signingKeyPublic: b64(`${deviceId}-sk`),
    currentSignedPreKeyId: `${deviceId}-spk-1`,
    status,
    isPrimary: status === 'active',
  });

  await SignedPreKey.create({
    deviceId,
    keyId: `${deviceId}-spk-1`,
    publicKey: b64(`${deviceId}-spk-pub`),
    signature: b64(`${deviceId}-spk-signature`),
    status: 'active',
    validFrom: new Date(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  if (oneTimeCount > 0) {
    await OneTimePreKey.insertMany(
      Array.from({ length: oneTimeCount }).map((_, index) => ({
        deviceId,
        keyId: `${deviceId}-otk-${index + 1}`,
        publicKey: b64(`${deviceId}-otk-pub-${index + 1}`),
        status: 'available',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      })),
    );
  }
}

function buildEnvelope({
  conversationId,
  senderUserId,
  senderDeviceId,
  recipientUserId,
  recipientDeviceId,
  messageType = 'prekey_message',
  clientMessageId = `msg-${Date.now()}`,
  messageIndex = 0,
  previousChainLength = 0,
  bootstrapReservationId = null,
  usedSignedPreKeyId = null,
  usedOneTimePreKeyId = null,
}) {
  return {
    protocolVersion: 'E2EE_V2',
    messageType,
    clientMessageId,
    conversationId: String(conversationId),
    senderUserId: String(senderUserId),
    senderDeviceId,
    recipientUserId: String(recipientUserId),
    recipientDeviceId,
    ciphertext: b64(`${clientMessageId}-ciphertext`),
    iv: b64(`${clientMessageId}-iv-123456789012`),
    authTag: b64(`${clientMessageId}-auth-tag`),
    ephemeralPublicKey: b64(`${clientMessageId}-ephemeral-public-key`),
    messageIndex,
    previousChainLength,
    bootstrapReservationId,
    usedSignedPreKeyId,
    usedOneTimePreKeyId,
  };
}

describe('e2eeMessage.service', () => {
  let app;
  let httpServer;
  let createSeedUserAndLogin;
  let ensureTestDatabaseConnection;
  let userA;
  let userB;
  let userC;

  beforeAll(async () => {
    const mod = await import('../socket.js');
    app = mod.app;
    const helpers = await import('./helpers.js');
    ensureTestDatabaseConnection = helpers.ensureTestDatabaseConnection;
    createSeedUserAndLogin = helpers.createSeedUserAndLogin;
    await ensureTestDatabaseConnection();
    await new Promise((resolve) => {
      httpServer = app.listen(0, '127.0.0.1', resolve);
    });
  });

  afterAll(async () => {
    if (!httpServer) return;
    await new Promise((resolve) => {
      httpServer.close(resolve);
      httpServer.closeAllConnections?.();
    });
  });

  beforeEach(async () => {
    await Promise.all([
      BootstrapReservation.deleteMany({}),
      Message.deleteMany({}),
      Conversation.deleteMany({}),
      OneTimePreKey.deleteMany({}),
      SignedPreKey.deleteMany({}),
      Device.deleteMany({}),
      Conversation.init(),
      Message.init(),
      Device.init(),
      BootstrapReservation.init(),
      OneTimePreKey.init(),
      SignedPreKey.init(),
    ]);

    userA = await createSeedUserAndLogin(
      { username: 'e2ee_service_a', email: 'e2ee_service_a@example.com' },
      { server: httpServer },
    );
    userB = await createSeedUserAndLogin(
      { username: 'e2ee_service_b', email: 'e2ee_service_b@example.com' },
      { server: httpServer },
    );
    userC = await createSeedUserAndLogin(
      { username: 'e2ee_service_c', email: 'e2ee_service_c@example.com' },
      { server: httpServer },
    );

    await seedActiveDevice(userA.userId, 'dev-a-1');
    await seedActiveDevice(userB.userId, 'dev-b-1');
    await seedActiveDevice(userC.userId, 'dev-c-1');
  });

  it('crea una conversazione E2EE_V2 con binding device e sessionState PENDING', async () => {
    const result = await createE2eeConversation({
      initiatorUserId: userA.userId,
      responderUserId: userB.userId,
      senderDeviceId: 'dev-a-1',
    });

    expect(result.statusCode).toBe(200);
    expect(result.data.protocolVersion).toBe('E2EE_V2');
    expect(result.data.sessionState).toBe('PENDING');
    expect(result.data.initiatorDeviceId).toBe('dev-a-1');
    expect(result.data.responderDeviceId).toBe('dev-b-1');
    expect(result.data.participantDevices.get(String(userA.userId))).toBe('dev-a-1');
    expect(result.data.participantDevices.get(String(userB.userId))).toBe('dev-b-1');
  });

  it('crea bootstrap reservation e riserva una one-time prekey', async () => {
    const conversation = await createE2eeConversation({
      initiatorUserId: userA.userId,
      responderUserId: userB.userId,
      senderDeviceId: 'dev-a-1',
    });

    const bundle = await getE2eePrekeyBundle({
      initiatorUserId: userA.userId,
      initiatorDeviceId: 'dev-a-1',
      responderUserId: userB.userId,
      conversationId: conversation.data._id,
    });

    expect(bundle.statusCode).toBe(200);
    expect(bundle.data.bootstrapReservationId).toBeTruthy();
    expect(bundle.data.deviceId).toBe('dev-b-1');

    const reservation = await BootstrapReservation.findOne({
      reservationId: bundle.data.bootstrapReservationId,
    }).lean();
    expect(reservation).toBeTruthy();
    expect(reservation.status).toBe('PENDING');
    expect(reservation.oneTimePreKeyId).toBe(bundle.data.oneTimePreKey.keyId);

    const otk = await OneTimePreKey.findOne({
      deviceId: 'dev-b-1',
      keyId: bundle.data.oneTimePreKey.keyId,
    }).lean();
    expect(otk.status).toBe('reserved');
  });

  it('restituisce 503 se il destinatario non ha OTK disponibili', async () => {
    await Device.deleteOne({ deviceId: 'dev-b-1' });
    await SignedPreKey.deleteMany({ deviceId: 'dev-b-1' });
    await OneTimePreKey.deleteMany({ deviceId: 'dev-b-1' });
    await seedActiveDevice(userB.userId, 'dev-b-1', { oneTimeCount: 0 });

    await expect(
      getE2eePrekeyBundle({
        initiatorUserId: userA.userId,
        initiatorDeviceId: 'dev-a-1',
        responderUserId: userB.userId,
      }),
    ).rejects.toMatchObject({
      statusCode: 503,
      code: 'PREKEY_BUNDLE_UNAVAILABLE',
    });
  });

  it('rifiuta una reservation scaduta con 409', async () => {
    const conversation = await createE2eeConversation({
      initiatorUserId: userA.userId,
      responderUserId: userB.userId,
      senderDeviceId: 'dev-a-1',
    });
    const bundle = await getE2eePrekeyBundle({
      initiatorUserId: userA.userId,
      initiatorDeviceId: 'dev-a-1',
      responderUserId: userB.userId,
      conversationId: conversation.data._id,
    });

    await BootstrapReservation.updateOne(
      { reservationId: bundle.data.bootstrapReservationId },
      { $set: { expiresAt: new Date(Date.now() - 1000) } },
    );

    const envelope = buildEnvelope({
      conversationId: conversation.data._id,
      senderUserId: userA.userId,
      senderDeviceId: 'dev-a-1',
      recipientUserId: userB.userId,
      recipientDeviceId: 'dev-b-1',
      bootstrapReservationId: bundle.data.bootstrapReservationId,
      usedSignedPreKeyId: bundle.data.signedPreKey.keyId,
      usedOneTimePreKeyId: bundle.data.oneTimePreKey.keyId,
    });

    await expect(
      sendE2eeMessage({
        authenticatedUserId: userA.userId,
        conversationId: conversation.data._id,
        payload: envelope,
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'BOOTSTRAP_RESERVATION_INVALID',
    });
  });

  it('rifiuta una reservation gia consumata con 409', async () => {
    const conversation = await createE2eeConversation({
      initiatorUserId: userA.userId,
      responderUserId: userB.userId,
      senderDeviceId: 'dev-a-1',
    });
    const bundle = await getE2eePrekeyBundle({
      initiatorUserId: userA.userId,
      initiatorDeviceId: 'dev-a-1',
      responderUserId: userB.userId,
      conversationId: conversation.data._id,
    });

    const first = await sendE2eeMessage({
      authenticatedUserId: userA.userId,
      conversationId: conversation.data._id,
      payload: buildEnvelope({
        conversationId: conversation.data._id,
        senderUserId: userA.userId,
        senderDeviceId: 'dev-a-1',
        recipientUserId: userB.userId,
        recipientDeviceId: 'dev-b-1',
        bootstrapReservationId: bundle.data.bootstrapReservationId,
        usedSignedPreKeyId: bundle.data.signedPreKey.keyId,
        usedOneTimePreKeyId: bundle.data.oneTimePreKey.keyId,
        clientMessageId: 'msg-first',
      }),
    });
    expect(first.statusCode).toBe(201);

    await expect(
      sendE2eeMessage({
        authenticatedUserId: userA.userId,
        conversationId: conversation.data._id,
        payload: buildEnvelope({
          conversationId: conversation.data._id,
          senderUserId: userA.userId,
          senderDeviceId: 'dev-a-1',
          recipientUserId: userB.userId,
          recipientDeviceId: 'dev-b-1',
          bootstrapReservationId: bundle.data.bootstrapReservationId,
          usedSignedPreKeyId: bundle.data.signedPreKey.keyId,
          usedOneTimePreKeyId: bundle.data.oneTimePreKey.keyId,
          clientMessageId: 'msg-second',
        }),
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'BOOTSTRAP_RESERVATION_INVALID',
    });
  });

  it('rifiuta una reservation usata da un altro device con 409', async () => {
    await seedActiveDevice(userA.userId, 'dev-a-2', { oneTimeCount: 1, status: 'retired' });
    await Device.updateOne(
      { deviceId: 'dev-a-2' },
      { $set: { status: 'active', isPrimary: false } },
    );
    await Device.updateOne({ deviceId: 'dev-a-1' }, { $set: { isPrimary: false } });

    const conversation = await createE2eeConversation({
      initiatorUserId: userA.userId,
      responderUserId: userB.userId,
      senderDeviceId: 'dev-a-2',
    });
    const bundle = await getE2eePrekeyBundle({
      initiatorUserId: userA.userId,
      initiatorDeviceId: 'dev-a-1',
      responderUserId: userB.userId,
      conversationId: conversation.data._id,
    });

    await expect(
      sendE2eeMessage({
        authenticatedUserId: userA.userId,
        conversationId: conversation.data._id,
        payload: buildEnvelope({
          conversationId: conversation.data._id,
          senderUserId: userA.userId,
          senderDeviceId: 'dev-a-2',
          recipientUserId: userB.userId,
          recipientDeviceId: 'dev-b-1',
          bootstrapReservationId: bundle.data.bootstrapReservationId,
          usedSignedPreKeyId: bundle.data.signedPreKey.keyId,
          usedOneTimePreKeyId: bundle.data.oneTimePreKey.keyId,
        }),
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'BOOTSTRAP_RESERVATION_INVALID',
    });
  });

  it('accetta prekey_message e ratchet_message, senza plaintext nel DB e senza decrypt server-side', async () => {
    const conversation = await createE2eeConversation({
      initiatorUserId: userA.userId,
      responderUserId: userB.userId,
      senderDeviceId: 'dev-a-1',
    });
    const bundle = await getE2eePrekeyBundle({
      initiatorUserId: userA.userId,
      initiatorDeviceId: 'dev-a-1',
      responderUserId: userB.userId,
      conversationId: conversation.data._id,
    });

    const prekeyResult = await sendE2eeMessage({
      authenticatedUserId: userA.userId,
      conversationId: conversation.data._id,
      payload: buildEnvelope({
        conversationId: conversation.data._id,
        senderUserId: userA.userId,
        senderDeviceId: 'dev-a-1',
        recipientUserId: userB.userId,
        recipientDeviceId: 'dev-b-1',
        bootstrapReservationId: bundle.data.bootstrapReservationId,
        usedSignedPreKeyId: bundle.data.signedPreKey.keyId,
        usedOneTimePreKeyId: bundle.data.oneTimePreKey.keyId,
        clientMessageId: 'msg-prekey',
      }),
    });
    expect(prekeyResult.statusCode).toBe(201);

    const ratchetResult = await sendE2eeMessage({
      authenticatedUserId: userA.userId,
      conversationId: conversation.data._id,
      payload: buildEnvelope({
        conversationId: conversation.data._id,
        senderUserId: userA.userId,
        senderDeviceId: 'dev-a-1',
        recipientUserId: userB.userId,
        recipientDeviceId: 'dev-b-1',
        messageType: 'ratchet_message',
        messageIndex: 1,
        clientMessageId: 'msg-ratchet',
      }),
    });
    expect(ratchetResult.statusCode).toBe(201);

    const stored = await Message.find({
      conversationId: conversation.data._id,
      protocolVersion: 'E2EE_V2',
    })
      .sort({ createdAt: 1 })
      .lean();

    expect(stored).toHaveLength(2);
    expect(stored[0].text).toBeUndefined();
    expect(stored[0].ciphertext).toBeTruthy();
    expect(JSON.stringify(stored[0])).not.toContain('plaintext');

    const updatedConversation = await Conversation.findById(conversation.data._id).lean();
    expect(updatedConversation.sessionState).toBe('ACTIVE');
  });

  it('rifiuta payload con campi vietati e con text', async () => {
    const conversation = await createE2eeConversation({
      initiatorUserId: userA.userId,
      responderUserId: userB.userId,
      senderDeviceId: 'dev-a-1',
    });
    const bundle = await getE2eePrekeyBundle({
      initiatorUserId: userA.userId,
      initiatorDeviceId: 'dev-a-1',
      responderUserId: userB.userId,
      conversationId: conversation.data._id,
    });

    await expect(
      sendE2eeMessage({
        authenticatedUserId: userA.userId,
        conversationId: conversation.data._id,
        payload: {
          ...buildEnvelope({
            conversationId: conversation.data._id,
            senderUserId: userA.userId,
            senderDeviceId: 'dev-a-1',
            recipientUserId: userB.userId,
            recipientDeviceId: 'dev-b-1',
            bootstrapReservationId: bundle.data.bootstrapReservationId,
            usedSignedPreKeyId: bundle.data.signedPreKey.keyId,
            usedOneTimePreKeyId: bundle.data.oneTimePreKey.keyId,
            clientMessageId: 'msg-bad-text',
          }),
          text: 'nope',
        },
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      sendE2eeMessage({
        authenticatedUserId: userA.userId,
        conversationId: conversation.data._id,
        payload: {
          ...buildEnvelope({
            conversationId: conversation.data._id,
            senderUserId: userA.userId,
            senderDeviceId: 'dev-a-1',
            recipientUserId: userB.userId,
            recipientDeviceId: 'dev-b-1',
            bootstrapReservationId: bundle.data.bootstrapReservationId,
            usedSignedPreKeyId: bundle.data.signedPreKey.keyId,
            usedOneTimePreKeyId: bundle.data.oneTimePreKey.keyId,
            clientMessageId: 'msg-bad-key',
          }),
          rootKey: 'forbidden',
        },
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('legge la cronologia con paginazione a cursor ed esclude i soft-deleted', async () => {
    const conversation = await createE2eeConversation({
      initiatorUserId: userA.userId,
      responderUserId: userB.userId,
      senderDeviceId: 'dev-a-1',
    });
    const createdAtBase = Date.now() - 60_000;

    await Message.insertMany(
      Array.from({ length: 55 }).map((_, index) => ({
        conversationId: conversation.data._id,
        sender: new mongoose.Types.ObjectId(String(userA.userId)),
        protocolVersion: 'E2EE_V2',
        clientMessageId: `cursor-${index}`,
        senderUserId: String(userA.userId),
        senderDeviceId: 'dev-a-1',
        recipientUserId: String(userB.userId),
        recipientDeviceId: 'dev-b-1',
        messageType: 'ratchet_message',
        ciphertext: b64(`cursor-cipher-${index}`),
        iv: b64(`cursor-iv-${index}-123456789012`),
        authTag: b64(`cursor-auth-${index}`),
        ephemeralPublicKey: b64(`cursor-eph-${index}`),
        messageIndex: index + 1,
        previousChainLength: 0,
        createdAt: new Date(createdAtBase + index * 1000),
        updatedAt: new Date(createdAtBase + index * 1000),
      })),
    );

    const firstMessage = await Message.findOne({
      conversationId: conversation.data._id,
      clientMessageId: 'cursor-10',
    });
    await Message.updateOne(
      { _id: firstMessage._id },
      { $set: { deletedAt: new Date(), deletedBy: String(userA.userId) } },
    );

    const page1 = await getE2eeMessages({
      authenticatedUserId: userB.userId,
      conversationId: conversation.data._id,
    });
    expect(page1.statusCode).toBe(200);
    expect(page1.data.messages).toHaveLength(50);
    expect(page1.data.messages.find((msg) => msg.clientMessageId === 'cursor-10')).toBeUndefined();

    const page2 = await getE2eeMessages({
      authenticatedUserId: userB.userId,
      conversationId: conversation.data._id,
      cursor: page1.data.nextCursor,
    });
    expect(page2.statusCode).toBe(200);
    expect(page2.data.messages).toHaveLength(4);
  });

  it('soft delete imposta tombstone e il messaggio non compare piu in API', async () => {
    const conversation = await createE2eeConversation({
      initiatorUserId: userA.userId,
      responderUserId: userB.userId,
      senderDeviceId: 'dev-a-1',
    });
    const bundle = await getE2eePrekeyBundle({
      initiatorUserId: userA.userId,
      initiatorDeviceId: 'dev-a-1',
      responderUserId: userB.userId,
      conversationId: conversation.data._id,
    });
    const created = await sendE2eeMessage({
      authenticatedUserId: userA.userId,
      conversationId: conversation.data._id,
      payload: buildEnvelope({
        conversationId: conversation.data._id,
        senderUserId: userA.userId,
        senderDeviceId: 'dev-a-1',
        recipientUserId: userB.userId,
        recipientDeviceId: 'dev-b-1',
        bootstrapReservationId: bundle.data.bootstrapReservationId,
        usedSignedPreKeyId: bundle.data.signedPreKey.keyId,
        usedOneTimePreKeyId: bundle.data.oneTimePreKey.keyId,
        clientMessageId: 'msg-delete',
      }),
    });

    await deleteE2eeMessage({
      authenticatedUserId: userA.userId,
      conversationId: conversation.data._id,
      messageId: created.data.messageId,
    });

    const stored = await Message.findById(created.data.messageId).lean();
    expect(stored.deletedAt).toBeTruthy();
    expect(stored.deletedBy).toBe(String(userA.userId));
    expect(stored.ciphertext).toBeTruthy();

    const history = await getE2eeMessages({
      authenticatedUserId: userA.userId,
      conversationId: conversation.data._id,
    });
    expect(history.data.messages).toHaveLength(0);
  });

  it('rifiuta accesso a utente non partecipante e device revocato', async () => {
    const conversation = await createE2eeConversation({
      initiatorUserId: userA.userId,
      responderUserId: userB.userId,
      senderDeviceId: 'dev-a-1',
    });

    await expect(
      getE2eeMessages({
        authenticatedUserId: userC.userId,
        conversationId: conversation.data._id,
      }),
    ).rejects.toMatchObject({ statusCode: 404 });

    await Device.updateOne({ deviceId: 'dev-a-1' }, { $set: { status: 'revoked' } });

    const bundle = await getE2eePrekeyBundle({
      initiatorUserId: userA.userId,
      initiatorDeviceId: 'dev-a-1',
      responderUserId: userB.userId,
      conversationId: conversation.data._id,
    }).catch((error) => error);
    expect(bundle.statusCode || bundle.status).toBe(409);
  });
});
