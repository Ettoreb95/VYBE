import { describe, it, expect } from 'vitest';
import {
  generateUserKeyPair,
  encryptPrivateKeyWithPassword,
  decryptPrivateKeyWithPassword,
  encryptMessage,
  decryptMessage,
  computeSharedKey,
} from '../utils/crypto';
import _sodium from 'libsodium-wrappers';

describe('crypto utils (libsodium)', () => {
  it('generateUserKeyPair: genera chiavi base64', async () => {
    const kp = await generateUserKeyPair();
    expect(typeof kp.publicKeyBase64).toBe('string');
    expect(typeof kp.privateKeyBase64).toBe('string');
    expect(kp.publicKeyBase64.length).toBeGreaterThan(20);
    expect(kp.privateKeyBase64.length).toBeGreaterThan(20);
  });

  it('encrypt/decrypt private key con password: round-trip e fail su password errata', async () => {
    const { privateKeyBase64 } = await generateUserKeyPair();
    const password = 'Password123!';

    const enc = await encryptPrivateKeyWithPassword(privateKeyBase64, password);
    const dec = await decryptPrivateKeyWithPassword(enc, password);
    expect(dec).toBe(privateKeyBase64);

    await expect(decryptPrivateKeyWithPassword(enc, 'wrong-pass')).rejects.toBeTruthy();
  });

  it('encrypt/decrypt message: round-trip', async () => {
    await _sodium.ready;
    const sodium = _sodium;
    const key = sodium.randombytes_buf(sodium.crypto_secretbox_KEYBYTES);
    const keyB64 = sodium.to_base64(key, sodium.base64_variants.ORIGINAL);

    const enc = await encryptMessage('ciao', keyB64);
    const dec = await decryptMessage(enc, keyB64);
    expect(dec).toBe('ciao');
  });

  it('computeSharedKey: simmetria ECDH (Apriv+Bpub == Bpriv+Apub)', async () => {
    const a = await generateUserKeyPair();
    const b = await generateUserKeyPair();

    const ab = await computeSharedKey(a.privateKeyBase64, b.publicKeyBase64);
    const ba = await computeSharedKey(b.privateKeyBase64, a.publicKeyBase64);
    expect(ab).toBe(ba);
  });
});
