import crypto from 'crypto';

function hkdfSha256(ikm, info) {
  const key = crypto.hkdfSync(
    'sha256',
    ikm,
    Buffer.alloc(0),
    Buffer.from(String(info || ''), 'utf8'),
    32,
  );
  return Buffer.from(key).toString('hex');
}

function computeEcdhSecret(privateKeyBase64, publicKeyBase64) {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.from(String(privateKeyBase64), 'base64'));
  return ecdh.computeSecret(Buffer.from(String(publicKeyBase64), 'base64'));
}

export function generateEphemeralKeyPair() {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  return {
    ephemeralPublicKeyBase64: ecdh.getPublicKey().toString('base64'),
    ephemeralPrivateKeyBase64: ecdh.getPrivateKey().toString('base64'),
  };
}

export function computeSharedSecretInitiator({
  initiatorPrivateKeyBase64,
  recipientPublicKeyBase64,
  ephemeralPrivateKeyBase64,
  conversationId,
}) {
  const dh1 = computeEcdhSecret(initiatorPrivateKeyBase64, recipientPublicKeyBase64);

  const eph = crypto.createECDH('prime256v1');
  eph.setPrivateKey(Buffer.from(String(ephemeralPrivateKeyBase64), 'base64'));
  const ephemeralPublicKeyBase64 = eph.getPublicKey().toString('base64');
  const dh2 = eph.computeSecret(Buffer.from(String(recipientPublicKeyBase64), 'base64'));

  const ikm = Buffer.concat([dh1, dh2]);
  const sharedKeyHex = hkdfSha256(ikm, conversationId);
  return { sharedKeyHex, ephemeralPublicKeyBase64 };
}

export function computeSharedSecretRecipient({
  recipientPrivateKeyBase64,
  initiatorPublicKeyBase64,
  ephemeralPublicKeyBase64,
  conversationId,
}) {
  const dh1 = computeEcdhSecret(recipientPrivateKeyBase64, initiatorPublicKeyBase64);
  const dh2 = computeEcdhSecret(recipientPrivateKeyBase64, ephemeralPublicKeyBase64);
  const ikm = Buffer.concat([dh1, dh2]);
  const sharedKeyHex = hkdfSha256(ikm, conversationId);
  return { sharedKeyHex };
}

export function deriveSymmetricKey(sharedSecretHex, contextInfo) {
  const ikm = Buffer.from(String(sharedSecretHex || ''), 'hex');
  return hkdfSha256(ikm, contextInfo);
}
