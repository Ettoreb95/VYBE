/**
 * @jest-environment node
 */
import crypto from 'crypto';
import request from 'supertest';
import { describe, expect, it } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';
import Device from '../models/device.model.js';
import SignedPreKey from '../models/signedPreKey.model.js';
import OneTimePreKey from '../models/oneTimePreKey.model.js';
import deviceService from '../services/device.service.js';

function toBase64Url(buffer) {
  return Buffer.from(buffer).toString('base64url');
}

function buildDevicePayload({ oneTimeCount = 25 } = {}) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const signingKeyPublic = toBase64Url(publicKey.export({ format: 'der', type: 'spki' }));
  const signedPreKeyPublicBytes = crypto.randomBytes(32);
  const signedPreKeySignature = crypto.sign(null, signedPreKeyPublicBytes, privateKey);

  return {
    label: 'Primary browser',
    platform: 'web',
    protocolVersion: 'E2EE_V2',
    identityKeyPublic: toBase64Url(crypto.randomBytes(32)),
    signingKeyPublic,
    signedPreKey: {
      keyId: `spk-${crypto.randomUUID()}`,
      publicKey: toBase64Url(signedPreKeyPublicBytes),
      signature: toBase64Url(signedPreKeySignature),
    },
    oneTimePreKeys: Array.from({ length: oneTimeCount }, () => ({
      keyId: `otk-${crypto.randomUUID()}`,
      publicKey: toBase64Url(crypto.randomBytes(32)),
    })),
  };
}

describe('device.service / devices API', () => {
  it('registra un device con signed prekey e pool iniziale di one-time prekeys', async () => {
    const session = await createUserAndLogin({
      username: 'e2ee_device_owner',
      email: 'e2ee_device_owner@example.com',
    });
    const payload = buildDevicePayload();

    const result = await deviceService.registerDevice({ userId: session.userId, payload });

    expect(result.statusCode).toBe(201);
    expect(result.data.deviceId).toMatch(/^dev_/);
    expect(result.data.currentSignedPreKeyId).toBe(payload.signedPreKey.keyId);
    expect(result.data.oneTimePreKeyCount).toBe(25);

    const device = await Device.findOne({
      userId: session.userId,
      deviceId: result.data.deviceId,
    }).lean();
    const signedPreKey = await SignedPreKey.findOne({
      deviceId: result.data.deviceId,
      status: 'active',
    }).lean();
    const oneTimeCount = await OneTimePreKey.countDocuments({ deviceId: result.data.deviceId });

    expect(device).toBeTruthy();
    expect(device?.isPrimary).toBe(true);
    expect(signedPreKey?.keyId).toBe(payload.signedPreKey.keyId);
    expect(oneTimeCount).toBe(25);
  });

  it('richiede autenticazione per la lista device', async () => {
    const res = await request(app).get('/api/v1/devices');
    expect(res.statusCode).toBe(401);
  });

  it('richiede CSRF per la registrazione del device', async () => {
    const session = await createUserAndLogin({
      username: 'e2ee_device_csrf',
      email: 'e2ee_device_csrf@example.com',
    });

    const res = await request(app)
      .post('/api/v1/devices')
      .set('Cookie', session.token)
      .send(buildDevicePayload());

    expect(res.statusCode).toBe(403);
    expect(res.body?.message).toBe('Invalid CSRF token');
  });

  it('rifiuta payload con campi vietati', async () => {
    const session = await createUserAndLogin({
      username: 'e2ee_device_forbidden',
      email: 'e2ee_device_forbidden@example.com',
    });

    const res = await request(app)
      .post('/api/v1/devices')
      .set('x-csrf-token', session.csrfToken)
      .set('Cookie', `${session.token}; csrf-token=${session.csrfToken}`)
      .send({
        ...buildDevicePayload(),
        privateKey: 'must-not-be-accepted',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body?.code).toBe('VALIDATION_ERROR');
  });

  it('rifiuta anche root key, chain key, skipped key e conversation key nei payload device', async () => {
    const session = await createUserAndLogin({
      username: 'e2ee_device_forbidden_matrix',
      email: 'e2ee_device_forbidden_matrix@example.com',
    });

    for (const forbiddenField of ['rootKey', 'chainKey', 'skippedKeys', 'conversationKey']) {
      const res = await request(app)
        .post('/api/v1/devices')
        .set('x-csrf-token', session.csrfToken)
        .set('Cookie', `${session.token}; csrf-token=${session.csrfToken}`)
        .send({
          ...buildDevicePayload(),
          [forbiddenField]: 'must-not-be-accepted',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body?.code).toBe('VALIDATION_ERROR');
    }
  });

  it('non consente a un altro utente di revocare un device che non gli appartiene', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_device_owner_two',
      email: 'e2ee_device_owner_two@example.com',
    });
    const outsider = await createUserAndLogin({
      username: 'e2ee_device_outsider',
      email: 'e2ee_device_outsider@example.com',
    });

    const created = await deviceService.registerDevice({
      userId: owner.userId,
      payload: buildDevicePayload(),
    });

    const res = await request(app)
      .delete(`/api/v1/devices/${created.data.deviceId}`)
      .set('x-csrf-token', outsider.csrfToken)
      .set('Cookie', `${outsider.token}; csrf-token=${outsider.csrfToken}`);

    expect(res.statusCode).toBe(404);
    expect(res.body?.code).toBe('DEVICE_NOT_FOUND');
  });

  it('impedisce di registrare un secondo device attivo in Fase 1', async () => {
    const session = await createUserAndLogin({
      username: 'e2ee_device_single',
      email: 'e2ee_device_single@example.com',
    });

    await deviceService.registerDevice({ userId: session.userId, payload: buildDevicePayload() });

    await expect(
      deviceService.registerDevice({ userId: session.userId, payload: buildDevicePayload() }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'ACTIVE_DEVICE_EXISTS',
    });
  });
});
