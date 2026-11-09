/**
 * @jest-environment node
 */
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import mongoose from 'mongoose';
import Device from '../models/device.model.js';
import SignedPreKey from '../models/signedPreKey.model.js';
import OneTimePreKey from '../models/oneTimePreKey.model.js';
import BootstrapReservation from '../models/bootstrapReservation.model.js';
import Conversation from '../models/conversation.model.js';
import Message from '../models/message.model.js';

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

describe('API E2EE v2 - Milestone 2A', () => {
  const mockedIo = {
    to: jest.fn(),
    emit: jest.fn(),
  };

  let app;
  let createSeedUserAndLogin;
  let getCsrfToken;
  let ensureTestDatabaseConnection;
  let userA;
  let userB;
  let outsider;
  let csrfToken;

  beforeAll(async () => {
    const mod = await import('../socket.js');
    app = mod.app;
    const helpers = await import('./helpers.js');
    ensureTestDatabaseConnection = helpers.ensureTestDatabaseConnection;
    createSeedUserAndLogin = helpers.createSeedUserAndLogin;
    getCsrfToken = helpers.getCsrfToken;
    await ensureTestDatabaseConnection();
  });

  beforeEach(async () => {
    await Promise.all([
      BootstrapReservation.deleteMany({}),
      Message.deleteMany({}),
      Conversation.deleteMany({}),
      OneTimePreKey.deleteMany({}),
      SignedPreKey.deleteMany({}),
      Device.deleteMany({}),
    ]);

    mockedIo.to.mockClear();
    mockedIo.emit.mockClear();
    mockedIo.to.mockReturnValue(mockedIo);
    app.set('io', mockedIo);

    csrfToken = await getCsrfToken(app);
    userA = await createSeedUserAndLogin(
      {
        username: 'e2ee_api_a',
        email: 'e2ee_api_a@example.com',
      },
      { server: app },
    );
    userB = await createSeedUserAndLogin(
      {
        username: 'e2ee_api_b',
        email: 'e2ee_api_b@example.com',
      },
      { server: app },
    );
    outsider = await createSeedUserAndLogin(
      {
        username: 'e2ee_api_c',
        email: 'e2ee_api_c@example.com',
      },
      { server: app },
    );

    await seedActiveDevice(userA.userId, 'dev-a-1');
    await seedActiveDevice(userB.userId, 'dev-b-1');
    await seedActiveDevice(outsider.userId, 'dev-c-1');
  });

  it('crea conversazione, bundle, invia prekey_message e consegna via relay dedicato', async () => {
    const createRes = await request(app)
      .post(`/api/v1/e2ee/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .send({ senderDeviceId: 'dev-a-1' });

    expect(createRes.statusCode).toBe(200);
    expect(createRes.body.data.protocolVersion).toBe('E2EE_V2');

    const conversationId = createRes.body.data._id;
    const bundleRes = await request(app)
      .get(`/api/v1/e2ee/users/${userB.userId}/prekey-bundle`)
      .set('Cookie', userA.token)
      .query({ initiatorDeviceId: 'dev-a-1', conversationId });

    expect(bundleRes.statusCode).toBe(200);
    expect(bundleRes.body.data.bootstrapReservationId).toBeTruthy();

    const sendRes = await request(app)
      .post(`/api/v1/e2ee/conversations/${conversationId}/messages`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .send(
        buildEnvelope({
          conversationId,
          senderUserId: userA.userId,
          senderDeviceId: 'dev-a-1',
          recipientUserId: userB.userId,
          recipientDeviceId: 'dev-b-1',
          bootstrapReservationId: bundleRes.body.data.bootstrapReservationId,
          usedSignedPreKeyId: bundleRes.body.data.signedPreKey.keyId,
          usedOneTimePreKeyId: bundleRes.body.data.oneTimePreKey.keyId,
          clientMessageId: 'api-prekey-1',
        }),
      );

    expect(sendRes.statusCode).toBe(201);
    expect(sendRes.body.data.protocolVersion).toBe('E2EE_V2');
    expect(mockedIo.to).toHaveBeenCalledWith(userB.userId);
    expect(mockedIo.emit).toHaveBeenCalledWith(
      'e2ee:message:new',
      expect.objectContaining({
        clientMessageId: 'api-prekey-1',
        protocolVersion: 'E2EE_V2',
      }),
    );
  });

  it('restituisce la cronologia flat, con cursor, ed esclude i soft-deleted', async () => {
    const createRes = await request(app)
      .post(`/api/v1/e2ee/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .send({ senderDeviceId: 'dev-a-1' });
    const conversationId = createRes.body.data._id;

    await Message.insertMany(
      Array.from({ length: 52 }).map((_, index) => ({
        conversationId,
        sender: new mongoose.Types.ObjectId(String(userA.userId)),
        protocolVersion: 'E2EE_V2',
        clientMessageId: `api-cursor-${index}`,
        senderUserId: String(userA.userId),
        senderDeviceId: 'dev-a-1',
        recipientUserId: String(userB.userId),
        recipientDeviceId: 'dev-b-1',
        messageType: 'ratchet_message',
        ciphertext: b64(`api-cipher-${index}`),
        iv: b64(`api-iv-${index}-123456789012`),
        authTag: b64(`api-tag-${index}`),
        ephemeralPublicKey: b64(`api-eph-${index}`),
        messageIndex: index + 1,
        previousChainLength: 0,
        createdAt: new Date(Date.now() - (52 - index) * 1000),
        updatedAt: new Date(Date.now() - (52 - index) * 1000),
      })),
    );

    const deleted = await Message.findOne({
      conversationId,
      clientMessageId: 'api-cursor-3',
    });
    await Message.updateOne(
      { _id: deleted._id },
      { $set: { deletedAt: new Date(), deletedBy: String(userA.userId) } },
    );

    const page1 = await request(app)
      .get(`/api/v1/e2ee/conversations/${conversationId}/messages`)
      .set('Cookie', userB.token);

    expect(page1.statusCode).toBe(200);
    expect(page1.body.data.messages).toHaveLength(50);
    expect(page1.body.data.messages[0]).toEqual(
      expect.objectContaining({
        protocolVersion: 'E2EE_V2',
        senderDeviceId: 'dev-a-1',
        recipientDeviceId: 'dev-b-1',
      }),
    );
    expect(
      page1.body.data.messages.find((msg) => msg.clientMessageId === 'api-cursor-3'),
    ).toBeUndefined();

    const page2 = await request(app)
      .get(`/api/v1/e2ee/conversations/${conversationId}/messages`)
      .set('Cookie', userB.token)
      .query({ cursor: page1.body.data.nextCursor });

    expect(page2.statusCode).toBe(200);
    expect(page2.body.data.messages).toHaveLength(1);
  });

  it('soft delete esclude il messaggio dalle API e rifiuta utenti non partecipanti', async () => {
    const createRes = await request(app)
      .post(`/api/v1/e2ee/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .send({ senderDeviceId: 'dev-a-1' });
    const conversationId = createRes.body.data._id;

    const bundleRes = await request(app)
      .get(`/api/v1/e2ee/users/${userB.userId}/prekey-bundle`)
      .set('Cookie', userA.token)
      .query({ initiatorDeviceId: 'dev-a-1', conversationId });

    const sendRes = await request(app)
      .post(`/api/v1/e2ee/conversations/${conversationId}/messages`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .send(
        buildEnvelope({
          conversationId,
          senderUserId: userA.userId,
          senderDeviceId: 'dev-a-1',
          recipientUserId: userB.userId,
          recipientDeviceId: 'dev-b-1',
          bootstrapReservationId: bundleRes.body.data.bootstrapReservationId,
          usedSignedPreKeyId: bundleRes.body.data.signedPreKey.keyId,
          usedOneTimePreKeyId: bundleRes.body.data.oneTimePreKey.keyId,
          clientMessageId: 'api-delete-1',
        }),
      );

    const messageId = sendRes.body.data.messageId;
    const deleteRes = await request(app)
      .delete(`/api/v1/e2ee/conversations/${conversationId}/messages/${messageId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`);

    expect(deleteRes.statusCode).toBe(200);

    const listRes = await request(app)
      .get(`/api/v1/e2ee/conversations/${conversationId}/messages`)
      .set('Cookie', userA.token);
    expect(listRes.statusCode).toBe(200);
    expect(
      listRes.body.data.messages.find((msg) => String(msg._id) === String(messageId)),
    ).toBeUndefined();

    const outsiderRes = await request(app)
      .get(`/api/v1/e2ee/conversations/${conversationId}/messages`)
      .set('Cookie', outsider.token);
    expect(outsiderRes.statusCode).toBe(404);
  });

  it('rifiuta payload con text e mittente revocato', async () => {
    const createRes = await request(app)
      .post(`/api/v1/e2ee/conversations/${userB.userId}`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .send({ senderDeviceId: 'dev-a-1' });
    const conversationId = createRes.body.data._id;

    const bundleRes = await request(app)
      .get(`/api/v1/e2ee/users/${userB.userId}/prekey-bundle`)
      .set('Cookie', userA.token)
      .query({ initiatorDeviceId: 'dev-a-1', conversationId });

    const badPayloadRes = await request(app)
      .post(`/api/v1/e2ee/conversations/${conversationId}/messages`)
      .set('x-csrf-token', csrfToken)
      .set('Cookie', `${userA.token}; csrf-token=${csrfToken}`)
      .send({
        ...buildEnvelope({
          conversationId,
          senderUserId: userA.userId,
          senderDeviceId: 'dev-a-1',
          recipientUserId: userB.userId,
          recipientDeviceId: 'dev-b-1',
          bootstrapReservationId: bundleRes.body.data.bootstrapReservationId,
          usedSignedPreKeyId: bundleRes.body.data.signedPreKey.keyId,
          usedOneTimePreKeyId: bundleRes.body.data.oneTimePreKey.keyId,
          clientMessageId: 'api-bad-text',
        }),
        text: 'plaintext',
      });

    expect(badPayloadRes.statusCode).toBe(400);

    await Device.updateOne({ deviceId: 'dev-a-1' }, { $set: { status: 'revoked' } });

    const revokedRes = await request(app)
      .get(`/api/v1/e2ee/users/${userB.userId}/prekey-bundle`)
      .set('Cookie', userA.token)
      .query({ initiatorDeviceId: 'dev-a-1', conversationId });

    expect(revokedRes.statusCode).toBe(409);
    expect(revokedRes.body.code).toBe('DEVICE_REVOKED');
  });
});
