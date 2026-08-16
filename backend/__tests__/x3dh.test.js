import { describe, it, expect } from '@jest/globals';
import crypto from 'crypto';
import {
  computeSharedSecretInitiator,
  computeSharedSecretRecipient,
  generateEphemeralKeyPair,
  deriveSymmetricKey,
} from '../utils/x3dh.js';

function generateIdentityKeyPair() {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  return {
    publicKeyBase64: ecdh.getPublicKey().toString('base64'),
    privateKeyBase64: ecdh.getPrivateKey().toString('base64'),
  };
}

describe('x3dh (semplificato)', () => {
  it('initiator e recipient derivano lo stesso sharedKeyHex', () => {
    const initiator = generateIdentityKeyPair();
    const recipient = generateIdentityKeyPair();
    const { ephemeralPrivateKeyBase64 } = generateEphemeralKeyPair();

    const conversationId = 'c7f1c2e0-9d61-4b06-9d6c-9b7a4b7c2f0a';

    const initiatorRes = computeSharedSecretInitiator({
      initiatorPrivateKeyBase64: initiator.privateKeyBase64,
      recipientPublicKeyBase64: recipient.publicKeyBase64,
      ephemeralPrivateKeyBase64,
      conversationId,
    });

    const recipientRes = computeSharedSecretRecipient({
      recipientPrivateKeyBase64: recipient.privateKeyBase64,
      initiatorPublicKeyBase64: initiator.publicKeyBase64,
      ephemeralPublicKeyBase64: initiatorRes.ephemeralPublicKeyBase64,
      conversationId,
    });

    expect(recipientRes.sharedKeyHex).toBe(initiatorRes.sharedKeyHex);
    expect(typeof initiatorRes.sharedKeyHex).toBe('string');
    expect(initiatorRes.sharedKeyHex).toMatch(/^[0-9a-f]{64}$/);
  });

  it('deriveSymmetricKey è deterministica per lo stesso secret+context', () => {
    const sharedSecretHex = 'a'.repeat(64);
    const k1 = deriveSymmetricKey(sharedSecretHex, 'ctx-1');
    const k2 = deriveSymmetricKey(sharedSecretHex, 'ctx-1');
    const k3 = deriveSymmetricKey(sharedSecretHex, 'ctx-2');

    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);
    expect(k1).toMatch(/^[0-9a-f]{64}$/);
  });
});
