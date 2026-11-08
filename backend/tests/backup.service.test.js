/**
 * @jest-environment node
 */
import crypto from 'crypto';
import request from 'supertest';
import { describe, expect, it } from '@jest/globals';
import { app } from '../socket.js';
import { createUserAndLogin } from './helpers.js';
import backupService from '../services/backup.service.js';
import deviceService from '../services/device.service.js';

function toBase64Url(buffer) {
  return Buffer.from(buffer).toString('base64url');
}

function deriveBackupBlobFromPhrase(phrase, plaintextBuffer) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(phrase, salt, 32);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintextBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    salt: toBase64Url(salt),
    iv: toBase64Url(iv),
    authTag: toBase64Url(authTag),
    ciphertext: toBase64Url(ciphertext),
  };
}

function decryptBackupBlobWithPhrase({ phrase, salt, iv, authTag, ciphertext }) {
  const key = crypto.scryptSync(phrase, Buffer.from(salt, 'base64url'), 32);
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(iv, 'base64url'),
  );
  decipher.setAuthTag(Buffer.from(authTag, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64url')),
    decipher.final(),
  ]);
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

function buildBackupPayload(deviceId, ciphertextOverride = null) {
  return {
    backupVersion: 'E2EE_V2_BACKUP_1',
    deviceId,
    recoveryKeyConfigured: true,
    kdf: {
      name: 'argon2id',
      salt: toBase64Url(crypto.randomBytes(16)),
      params: {
        memoryKiB: 65536,
        iterations: 3,
        parallelism: 1,
      },
    },
    ciphertext: ciphertextOverride || toBase64Url(crypto.randomBytes(64)),
    iv: toBase64Url(crypto.randomBytes(12)),
    authTag: toBase64Url(crypto.randomBytes(16)),
    metadata: {
      encryptedBundleSchemaVersion: 1,
      itemCount: 2,
      hasSessionArchive: false,
    },
  };
}

describe('backup.service / backup API', () => {
  it('crea, recupera e revoca un backup crittografato opaco', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_backup_owner',
      email: 'e2ee_backup_owner@example.com',
    });
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: buildDevicePayload(),
    });
    const payload = buildBackupPayload(device.data.deviceId);

    const createRes = await request(app)
      .post('/api/v1/backup')
      .set('x-csrf-token', owner.csrfToken)
      .set('Cookie', `${owner.token}; csrf-token=${owner.csrfToken}`)
      .send(payload);

    expect(createRes.statusCode).toBe(201);
    expect(createRes.body?.data?.backupVersion).toBe('E2EE_V2_BACKUP_1');

    const getRes = await request(app).get('/api/v1/backup').set('Cookie', owner.token);

    expect(getRes.statusCode).toBe(200);
    expect(getRes.body?.data?.ciphertext).toBe(payload.ciphertext);
    expect(getRes.body?.data?.kdf?.name).toBe('argon2id');

    const deleteRes = await request(app)
      .delete('/api/v1/backup')
      .set('x-csrf-token', owner.csrfToken)
      .set('Cookie', `${owner.token}; csrf-token=${owner.csrfToken}`);

    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.body?.data?.status).toBe('deleted');
  });

  it('richiede autenticazione per leggere il backup', async () => {
    const res = await request(app).get('/api/v1/backup');
    expect(res.statusCode).toBe(401);
  });

  it("non consente di creare un backup usando il device di un altro utente", async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_backup_owner_two',
      email: 'e2ee_backup_owner_two@example.com',
    });
    const outsider = await createUserAndLogin({
      username: 'e2ee_backup_outsider',
      email: 'e2ee_backup_outsider@example.com',
    });
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: buildDevicePayload(),
    });

    const res = await request(app)
      .post('/api/v1/backup')
      .set('x-csrf-token', outsider.csrfToken)
      .set('Cookie', `${outsider.token}; csrf-token=${outsider.csrfToken}`)
      .send(buildBackupPayload(device.data.deviceId));

    expect(res.statusCode).toBe(404);
    expect(res.body?.code).toBe('DEVICE_NOT_FOUND');
  });

  it('rifiuta payload con campi vietati nel backup', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_backup_forbidden',
      email: 'e2ee_backup_forbidden@example.com',
    });
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: buildDevicePayload(),
    });

    const res = await request(app)
      .post('/api/v1/backup')
      .set('x-csrf-token', owner.csrfToken)
      .set('Cookie', `${owner.token}; csrf-token=${owner.csrfToken}`)
      .send({
        ...buildBackupPayload(device.data.deviceId),
        recoveryPhrase: 'must-not-be-accepted',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body?.code).toBe('VALIDATION_ERROR');
  });

  it('rifiuta anche root key, chain key, skipped key e conversation key nel backup', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_backup_forbidden_matrix',
      email: 'e2ee_backup_forbidden_matrix@example.com',
    });
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: buildDevicePayload(),
    });

    for (const forbiddenField of ['rootKey', 'chainKey', 'skippedKeys', 'conversationKey']) {
      const res = await request(app)
        .post('/api/v1/backup')
        .set('x-csrf-token', owner.csrfToken)
        .set('Cookie', `${owner.token}; csrf-token=${owner.csrfToken}`)
        .send({
          ...buildBackupPayload(device.data.deviceId),
          [forbiddenField]: 'must-not-be-accepted',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body?.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rifiuta un backup senza materiale KDF necessario alla recovery key', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_backup_missing_kdf',
      email: 'e2ee_backup_missing_kdf@example.com',
    });
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: buildDevicePayload(),
    });
    const payload = buildBackupPayload(device.data.deviceId);
    delete payload.kdf.salt;

    const res = await request(app)
      .post('/api/v1/backup')
      .set('x-csrf-token', owner.csrfToken)
      .set('Cookie', `${owner.token}; csrf-token=${owner.csrfToken}`)
      .send(payload);

    expect(res.statusCode).toBe(400);
    expect(res.body?.code).toBe('VALIDATION_ERROR');
  });

  it('tratta il blob di backup come opaco e non espone contenuto interpretabile senza recovery key', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_backup_opaque',
      email: 'e2ee_backup_opaque@example.com',
    });
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: buildDevicePayload(),
    });
    const opaqueCiphertext = toBase64Url(
      Buffer.from(JSON.stringify({ privateKey: 'should-not-leak', sessionArchive: ['x'] })),
    );

    await backupService.createOrRotateBackup({
      userId: owner.userId,
      payload: buildBackupPayload(device.data.deviceId, opaqueCiphertext),
    });

    const result = await backupService.getBackup({ userId: owner.userId });

    expect(result.statusCode).toBe(200);
    expect(result.data.ciphertext).toBe(opaqueCiphertext);
    expect(result.data).not.toHaveProperty('privateKey');
    expect(result.data).not.toHaveProperty('sessionArchive');
  });

  it('rifiuta il backup se recoveryKeyConfigured non e esplicitamente true', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_backup_missing_recovery_flag',
      email: 'e2ee_backup_missing_recovery_flag@example.com',
    });
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: buildDevicePayload(),
    });
    const payload = buildBackupPayload(device.data.deviceId);
    delete payload.recoveryKeyConfigured;

    const res = await request(app)
      .post('/api/v1/backup')
      .set('x-csrf-token', owner.csrfToken)
      .set('Cookie', `${owner.token}; csrf-token=${owner.csrfToken}`)
      .send(payload);

    expect(res.statusCode).toBe(400);
    expect(res.body?.code).toBe('VALIDATION_ERROR');
  });

  it('il backup resta indecifrabile con recovery phrase errata e senza leak lato server', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_backup_wrong_phrase',
      email: 'e2ee_backup_wrong_phrase@example.com',
    });
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: buildDevicePayload(),
    });
    const phrase = 'correct horse battery staple';
    const blob = deriveBackupBlobFromPhrase(
      phrase,
      Buffer.from(JSON.stringify({ secret: 'local-only', version: 1 }), 'utf8'),
    );

    await backupService.createOrRotateBackup({
      userId: owner.userId,
      payload: {
        ...buildBackupPayload(device.data.deviceId, blob.ciphertext),
        kdf: {
          name: 'scrypt',
          salt: blob.salt,
          params: { cost: 16384, blockSize: 8, parallelism: 1 },
        },
        iv: blob.iv,
        authTag: blob.authTag,
      },
    });

    const result = await backupService.getBackup({ userId: owner.userId });

    expect(() =>
      decryptBackupBlobWithPhrase({
        phrase: 'wrong phrase',
        salt: result.data.kdf.salt,
        iv: result.data.iv,
        authTag: result.data.authTag,
        ciphertext: result.data.ciphertext,
      }),
    ).toThrow();
    expect(result.data).not.toHaveProperty('secret');
  });

  it('rifiuta il backup quando il device e stato revocato', async () => {
    const owner = await createUserAndLogin({
      username: 'e2ee_backup_revoked',
      email: 'e2ee_backup_revoked@example.com',
    });
    const device = await deviceService.registerDevice({
      userId: owner.userId,
      payload: buildDevicePayload(),
    });

    await deviceService.revokeDevice({ userId: owner.userId, deviceId: device.data.deviceId });

    await expect(
      backupService.createOrRotateBackup({
        userId: owner.userId,
        payload: buildBackupPayload(device.data.deviceId),
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'DEVICE_REVOKED',
    });
  });
});
