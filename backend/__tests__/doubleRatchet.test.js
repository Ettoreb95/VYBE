import { describe, it, expect } from '@jest/globals';
import crypto from 'crypto';
import { initRatchetState, ratchetEncrypt, ratchetDecrypt } from '../utils/doubleRatchet.js';

function generateDhKeyPair() {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  return {
    publicKeyBase64: ecdh.getPublicKey().toString('base64'),
    privateKeyBase64: ecdh.getPrivateKey().toString('base64'),
  };
}

describe('doubleRatchet (semplificato)', () => {
  it('sender e receiver arrivano allo stesso plaintext', () => {
    const sharedKeyHex = crypto.randomBytes(32).toString('hex');
    const a = generateDhKeyPair();
    const b = generateDhKeyPair();

    const aState = initRatchetState({
      sharedKeyHex,
      isInitiator: true,
      localKeyPair: a,
      remotePublicKeyBase64: b.publicKeyBase64,
    });
    const bState = initRatchetState({
      sharedKeyHex,
      isInitiator: false,
      localKeyPair: b,
      remotePublicKeyBase64: a.publicKeyBase64,
    });

    const enc = ratchetEncrypt({ ratchetState: aState, plaintext: 'ciao' });

    const dec = ratchetDecrypt({
      ratchetState: bState,
      encryptedMessage: {
        ciphertext: enc.ciphertext,
        iv: enc.iv,
        authTag: enc.authTag,
        ratchetHeader: enc.ratchetHeader,
      },
    });

    expect(dec.plaintext).toBe('ciao');
  });

  it('forward secrecy: una message key usata non può essere riusata', () => {
    const sharedKeyHex = crypto.randomBytes(32).toString('hex');
    const a = generateDhKeyPair();
    const b = generateDhKeyPair();

    const aState = initRatchetState({
      sharedKeyHex,
      isInitiator: true,
      localKeyPair: a,
      remotePublicKeyBase64: b.publicKeyBase64,
    });
    let bState = initRatchetState({
      sharedKeyHex,
      isInitiator: false,
      localKeyPair: b,
      remotePublicKeyBase64: a.publicKeyBase64,
    });

    const enc = ratchetEncrypt({ ratchetState: aState, plaintext: 'm1' });

    const dec1 = ratchetDecrypt({
      ratchetState: bState,
      encryptedMessage: {
        ciphertext: enc.ciphertext,
        iv: enc.iv,
        authTag: enc.authTag,
        ratchetHeader: enc.ratchetHeader,
      },
    });
    bState = dec1.nextRatchetState;
    expect(dec1.plaintext).toBe('m1');

    expect(() =>
      ratchetDecrypt({
        ratchetState: bState,
        encryptedMessage: {
          ciphertext: enc.ciphertext,
          iv: enc.iv,
          authTag: enc.authTag,
          ratchetHeader: enc.ratchetHeader,
        },
      }),
    ).toThrow();
  });

  it('messaggi fuori ordine: decrypt corretto con skipped-key store', () => {
    const sharedKeyHex = crypto.randomBytes(32).toString('hex');
    const a = generateDhKeyPair();
    const b = generateDhKeyPair();

    let aState = initRatchetState({
      sharedKeyHex,
      isInitiator: true,
      localKeyPair: a,
      remotePublicKeyBase64: b.publicKeyBase64,
    });
    let bState = initRatchetState({
      sharedKeyHex,
      isInitiator: false,
      localKeyPair: b,
      remotePublicKeyBase64: a.publicKeyBase64,
    });

    const m1 = ratchetEncrypt({ ratchetState: aState, plaintext: 'uno' });
    aState = m1.nextRatchetState;
    const m2 = ratchetEncrypt({ ratchetState: aState, plaintext: 'due' });
    aState = m2.nextRatchetState;
    const m3 = ratchetEncrypt({ ratchetState: aState, plaintext: 'tre' });

    const d2 = ratchetDecrypt({
      ratchetState: bState,
      encryptedMessage: {
        ciphertext: m2.ciphertext,
        iv: m2.iv,
        authTag: m2.authTag,
        ratchetHeader: m2.ratchetHeader,
      },
    });
    bState = d2.nextRatchetState;
    expect(d2.plaintext).toBe('due');

    const d1 = ratchetDecrypt({
      ratchetState: bState,
      encryptedMessage: {
        ciphertext: m1.ciphertext,
        iv: m1.iv,
        authTag: m1.authTag,
        ratchetHeader: m1.ratchetHeader,
      },
    });
    bState = d1.nextRatchetState;
    expect(d1.plaintext).toBe('uno');

    const d3 = ratchetDecrypt({
      ratchetState: bState,
      encryptedMessage: {
        ciphertext: m3.ciphertext,
        iv: m3.iv,
        authTag: m3.authTag,
        ratchetHeader: m3.ratchetHeader,
      },
    });
    expect(d3.plaintext).toBe('tre');
  });
});
