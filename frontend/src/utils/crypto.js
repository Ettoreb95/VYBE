import _sodium from 'libsodium-wrappers';

export async function initCrypto() {
  await _sodium.ready;
  return _sodium;
}

function toBase64(sodium, bytes) {
  return sodium.to_base64(bytes, sodium.base64_variants.ORIGINAL);
}

function fromBase64(sodium, b64) {
  return sodium.from_base64(String(b64 || ''), sodium.base64_variants.ORIGINAL);
}

export async function generateUserKeyPair() {
  const sodium = await initCrypto();
  const { publicKey, privateKey } = sodium.crypto_kx_keypair();
  return {
    publicKeyBase64: toBase64(sodium, publicKey),
    privateKeyBase64: toBase64(sodium, privateKey),
  };
}

export async function encryptPrivateKeyWithPassword(privateKeyBase64, password) {
  const sodium = await initCrypto();

  const salt = sodium.randombytes_buf(sodium.crypto_pwhash_SALTBYTES);
  const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
  const isTest =
    (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.MODE === 'test') ||
    (typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'test');

  const key = sodium.crypto_pwhash(
    sodium.crypto_secretbox_KEYBYTES,
    String(password || ''),
    salt,
    isTest ? sodium.crypto_pwhash_OPSLIMIT_INTERACTIVE : sodium.crypto_pwhash_OPSLIMIT_MODERATE,
    isTest ? sodium.crypto_pwhash_MEMLIMIT_INTERACTIVE : sodium.crypto_pwhash_MEMLIMIT_MODERATE,
    sodium.crypto_pwhash_ALG_DEFAULT,
  );

  const pk = fromBase64(sodium, privateKeyBase64);
  const ciphertext = sodium.crypto_secretbox_easy(pk, nonce, key);

  return {
    ciphertext: toBase64(sodium, ciphertext),
    nonce: toBase64(sodium, nonce),
    salt: toBase64(sodium, salt),
  };
}

export async function decryptPrivateKeyWithPassword({ ciphertext, nonce, salt }, password) {
  const sodium = await initCrypto();

  const saltBytes = fromBase64(sodium, salt);
  const nonceBytes = fromBase64(sodium, nonce);
  const ctBytes = fromBase64(sodium, ciphertext);
  const isTest =
    (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.MODE === 'test') ||
    (typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'test');

  const key = sodium.crypto_pwhash(
    sodium.crypto_secretbox_KEYBYTES,
    String(password || ''),
    saltBytes,
    isTest ? sodium.crypto_pwhash_OPSLIMIT_INTERACTIVE : sodium.crypto_pwhash_OPSLIMIT_MODERATE,
    isTest ? sodium.crypto_pwhash_MEMLIMIT_INTERACTIVE : sodium.crypto_pwhash_MEMLIMIT_MODERATE,
    sodium.crypto_pwhash_ALG_DEFAULT,
  );

  const pk = sodium.crypto_secretbox_open_easy(ctBytes, nonceBytes, key);
  return toBase64(sodium, pk);
}

export async function encryptMessage(plaintext, conversationKeyBase64) {
  const sodium = await initCrypto();
  const key = fromBase64(sodium, conversationKeyBase64);
  if (key.length !== sodium.crypto_secretbox_KEYBYTES) {
    throw new Error('INVALID_CONVERSATION_KEY');
  }
  const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
  const ct = sodium.crypto_secretbox_easy(String(plaintext || ''), nonce, key);
  return { ciphertext: toBase64(sodium, ct), nonce: toBase64(sodium, nonce) };
}

export async function decryptMessage({ ciphertext, nonce }, conversationKeyBase64) {
  const sodium = await initCrypto();
  try {
    const key = fromBase64(sodium, conversationKeyBase64);
    if (key.length !== sodium.crypto_secretbox_KEYBYTES) return null;
    const nonceBytes = fromBase64(sodium, nonce);
    const ctBytes = fromBase64(sodium, ciphertext);
    const ptBytes = sodium.crypto_secretbox_open_easy(ctBytes, nonceBytes, key);
    return sodium.to_string(ptBytes);
  } catch {
    return null;
  }
}

export async function computeSharedKey(myPrivateKeyBase64, theirPublicKeyBase64) {
  const sodium = await initCrypto();
  const myPriv = fromBase64(sodium, myPrivateKeyBase64);
  const theirPub = fromBase64(sodium, theirPublicKeyBase64);
  const shared = sodium.crypto_scalarmult(myPriv, theirPub);
  return toBase64(sodium, shared);
}
