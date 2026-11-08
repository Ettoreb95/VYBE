/**
 * @jest-environment node
 */
import crypto from 'crypto';
import request from 'supertest';
import { describe, expect, it } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';
import SignedPreKey from '../models/signedPreKey.model.js';
import OneTimePreKey from '../models/oneTimePreKey.model.js';
import deviceService from '../services/device.service.js';
import prekeyService from '../services/prekey.service.js';

function toBase64Url(buffer) {
  return Buffer.from(buffer).toString('base64url');
}

function buildDeviceMaterial({ oneTimeCount = 25 } = {}) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const signingKeyPublic = toBase64Url(publicKey.export({ format: 'der', type: 'spki' }));
  const signedPreKeyPublicBytes = crypto.randomBytes(32);
  const signedPreKeySignature = crypto.sign(null, signedPreKeyPublicBytes, privateKey);

  return {
    payload: {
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
    },
    signingPrivateKey: privateKey,
  };
}

function buildRotatePayload(signingPrivateKey) {
  const signedPreKeyPublicBytes = crypto.randomBytes(32);
  const signature = crypto.sign(null, signedPreKeyPublicBytes, signingPrivateKey);

  return {
    signedPreKey: {
      keyId: `spk-${crypto.randomUUID()}`,
      publicKey: toBase64Url(signedPreKeyPublicBytes),
      signature: toBase64Url(signature),
    },
    oneTimePreKeys: [
      {
        keyId: `otk-${crypto.randomUUID()}`,
        publicKey: toBase64Url(crypto.randomBytes(32)),
      },
    ],
  };
}

describe('prekey.service / prekey bundle API', () => {
  it('riserva un bundle pubblico e consente la rotazione delle prekey sul device proprietario', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_prekey_owner',
      email: 'e2ee_prekey_owner@example.com',
    });
    const caller = await createUserAndLogin({
      username: 'e2ee_prekey_caller',
      email: 'e2ee_prekey_caller@example.com',
    });

    const deviceMaterial = buildDeviceMaterial();
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: deviceMaterial.payload,
    });

    const bundleRes = await request(app)
      .get(`/api/v1/users/${owner.userId}/prekey-bundle`)
      .set('Cookie', caller.token);

    expect(bundleRes.statusCode).toBe(200);
    expect(bundleRes.body?.data?.deviceId).toBe(device.data.deviceId);
    expect(bundleRes.body?.data?.signedPreKey?.keyId).toBeTruthy();
    expect(bundleRes.body?.data?.oneTimePreKey?.keyId).toBeTruthy();
    const rotated = await request(app)
      .post(`/api/v1/devices/${device.data.deviceId}/prekeys`)
      .set('x-csrf-token', owner.csrfToken)
      .set('Cookie', `${owner.token}; csrf-token=${owner.csrfToken}`)
      .send(buildRotatePayload(deviceMaterial.signingPrivateKey));

    expect(rotated.statusCode).toBe(200);
    expect(rotated.body?.data?.deviceId).toBe(device.data.deviceId);
    expect(rotated.body?.data?.currentSignedPreKeyId).toBeTruthy();
  });

  it('richiede autenticazione per recuperare un prekey bundle', async () => {
    const res = await request(app).get('/api/v1/users/507f1f77bcf86cd799439011/prekey-bundle');
    expect(res.statusCode).toBe(401);
  });

  it('non consente a un altro utente di ruotare le prekey di un device che non gli appartiene', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_prekey_owner_two',
      email: 'e2ee_prekey_owner_two@example.com',
    });
    const outsider = await createUserAndLogin({
      username: 'e2ee_prekey_outsider',
      email: 'e2ee_prekey_outsider@example.com',
    });
    const deviceMaterial = buildDeviceMaterial();
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: deviceMaterial.payload,
    });

    const res = await request(app)
      .post(`/api/v1/devices/${device.data.deviceId}/prekeys`)
      .set('x-csrf-token', outsider.csrfToken)
      .set('Cookie', `${outsider.token}; csrf-token=${outsider.csrfToken}`)
      .send(buildRotatePayload(deviceMaterial.signingPrivateKey));

    expect(res.statusCode).toBe(404);
    expect(res.body?.code).toBe('DEVICE_NOT_FOUND');
  });

  it('rifiuta payload con campi vietati durante la rotazione', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_prekey_forbidden',
      email: 'e2ee_prekey_forbidden@example.com',
    });
    const deviceMaterial = buildDeviceMaterial();
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: deviceMaterial.payload,
    });

    const res = await request(app)
      .post(`/api/v1/devices/${device.data.deviceId}/prekeys`)
      .set('x-csrf-token', owner.csrfToken)
      .set('Cookie', `${owner.token}; csrf-token=${owner.csrfToken}`)
      .send({
        ...buildRotatePayload(deviceMaterial.signingPrivateKey),
        rootKey: 'must-not-be-accepted',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body?.code).toBe('VALIDATION_ERROR');
  });

  it('rifiuta anche private key, chain key, skipped key e conversation key durante la rotazione', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_prekey_forbidden_matrix',
      email: 'e2ee_prekey_forbidden_matrix@example.com',
    });
    const deviceMaterial = buildDeviceMaterial();
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: deviceMaterial.payload,
    });

    for (const forbiddenField of ['privateKey', 'chainKey', 'skippedKeys', 'conversationKey']) {
      const res = await request(app)
        .post(`/api/v1/devices/${device.data.deviceId}/prekeys`)
        .set('x-csrf-token', owner.csrfToken)
        .set('Cookie', `${owner.token}; csrf-token=${owner.csrfToken}`)
        .send({
          ...buildRotatePayload(deviceMaterial.signingPrivateKey),
          [forbiddenField]: 'must-not-be-accepted',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body?.code).toBe('VALIDATION_ERROR');
    }
  });

  it('se una prekey e consumata una seconda volta restituisce PREKEY_ALREADY_CONSUMED', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_prekey_consumed',
      email: 'e2ee_prekey_consumed@example.com',
    });
    const deviceMaterial = buildDeviceMaterial();
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: deviceMaterial.payload,
    });
    const firstPreKey = await OneTimePreKey.findOne({ deviceId: device.data.deviceId })
      .sort({ createdAt: 1 })
      .lean();

    const consumed = await prekeyService.consumeOneTimePreKey({
      deviceId: device.data.deviceId,
      keyId: firstPreKey.keyId,
    });

    expect(consumed.statusCode).toBe(200);

    await expect(
      prekeyService.consumeOneTimePreKey({
        deviceId: device.data.deviceId,
        keyId: firstPreKey.keyId,
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'PREKEY_ALREADY_CONSUMED',
    });
  });

  it('rifiuta rotazione e bundle per un device revocato', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_prekey_revoked',
      email: 'e2ee_prekey_revoked@example.com',
    });
    const caller = await createUserAndLogin({
      username: 'e2ee_prekey_revoked_caller',
      email: 'e2ee_prekey_revoked_caller@example.com',
    });
    const deviceMaterial = buildDeviceMaterial();
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: deviceMaterial.payload,
    });

    await deviceService.revokeDevice({ userId: owner.userId, deviceId: device.data.deviceId });

    const rotateRes = await request(app)
      .post(`/api/v1/devices/${device.data.deviceId}/prekeys`)
      .set('x-csrf-token', owner.csrfToken)
      .set('Cookie', `${owner.token}; csrf-token=${owner.csrfToken}`)
      .send(buildRotatePayload(deviceMaterial.signingPrivateKey));

    expect(rotateRes.statusCode).toBe(409);
    expect(rotateRes.body?.code).toBe('DEVICE_REVOKED');

    const bundleRes = await request(app)
      .get(`/api/v1/users/${owner.userId}/prekey-bundle`)
      .set('Cookie', caller.token);

    expect(bundleRes.statusCode).toBe(410);
    expect(bundleRes.body?.code).toBe('DEVICE_REVOKED');
  });

  it('senza OneTimePreKey restituisce 503 PREKEY_BUNDLE_UNAVAILABLE senza reservation e senza consumare SignedPreKey', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_prekey_empty_pool',
      email: 'e2ee_prekey_empty_pool@example.com',
    });
    const caller = await createUserAndLogin({
      username: 'e2ee_prekey_empty_pool_caller',
      email: 'e2ee_prekey_empty_pool_caller@example.com',
    });
    const deviceMaterial = buildDeviceMaterial({ oneTimeCount: 25 });
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: deviceMaterial.payload,
    });
    const activeSignedPreKeyBefore = await SignedPreKey.findOne({
      deviceId: device.data.deviceId,
      status: 'active',
    }).lean();

    await OneTimePreKey.updateMany(
      { deviceId: device.data.deviceId },
      { $set: { status: 'consumed', consumedAt: new Date() }, $unset: { reservedAt: '' } },
    );

    const bundleRes = await request(app)
      .get(`/api/v1/users/${owner.userId}/prekey-bundle`)
      .set('Cookie', caller.token);

    expect(bundleRes.statusCode).toBe(503);
    expect(bundleRes.body?.code).toBe('PREKEY_BUNDLE_UNAVAILABLE');

    const reservedCount = await OneTimePreKey.countDocuments({
      deviceId: device.data.deviceId,
      status: 'reserved',
    });
    const activeSignedPreKeyAfter = await SignedPreKey.findOne({
      deviceId: device.data.deviceId,
      status: 'active',
    }).lean();

    expect(reservedCount).toBe(0);
    expect(activeSignedPreKeyAfter?.keyId).toBe(activeSignedPreKeyBefore?.keyId);
  });

  it("non consente di consumare una prekey di un altro utente quando l'ownership e verificata", async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_prekey_owner_three',
      email: 'e2ee_prekey_owner_three@example.com',
    });
    const outsider = await createUserAndLogin({
      username: 'e2ee_prekey_outsider_three',
      email: 'e2ee_prekey_outsider_three@example.com',
    });
    const deviceMaterial = buildDeviceMaterial();
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: deviceMaterial.payload,
    });
    const firstPreKey = await OneTimePreKey.findOne({ deviceId: device.data.deviceId })
      .sort({ createdAt: 1 })
      .lean();

    await expect(
      prekeyService.consumeOneTimePreKey({
        ownerUserId: outsider.userId,
        deviceId: device.data.deviceId,
        keyId: firstPreKey.keyId,
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
      code: 'DEVICE_NOT_FOUND',
    });
  });
});
