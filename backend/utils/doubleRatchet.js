import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;

function hmacSha256(keyHex, byte) {
  const h = crypto.createHmac('sha256', Buffer.from(String(keyHex), 'hex'));
  h.update(Buffer.from([byte]));
  return h.digest('hex');
}

function hkdfSplit({ ikm, saltHex, info, length = 64 }) {
  const out = crypto.hkdfSync(
    'sha256',
    ikm,
    Buffer.from(String(saltHex || ''), 'hex'),
    Buffer.from(String(info || ''), 'utf8'),
    length,
  );
  return Buffer.from(out);
}

function ecdhComputeSecret(privateKeyBase64, publicKeyBase64) {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.from(String(privateKeyBase64), 'base64'));
  return ecdh.computeSecret(Buffer.from(String(publicKeyBase64), 'base64'));
}

function encryptAesGcm(plaintext, keyHex) {
  const key = Buffer.from(String(keyHex), 'hex').slice(0, KEY_LENGTH);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

function decryptAesGcm({ ciphertext, iv, authTag }, keyHex) {
  const key = Buffer.from(String(keyHex), 'hex').slice(0, KEY_LENGTH);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(String(iv), 'base64'));
  decipher.setAuthTag(Buffer.from(String(authTag), 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(String(ciphertext), 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

function normalizeSkippedKeys(skippedKeys) {
  const arr = Array.isArray(skippedKeys) ? skippedKeys : [];
  const cleaned = arr
    .map((k) => ({
      header: String(k?.header || ''),
      messageKeyHex: String(k?.messageKeyHex || ''),
      createdAt: k?.createdAt instanceof Date ? k.createdAt : new Date(k?.createdAt || Date.now()),
    }))
    .filter((k) => k.header && /^[0-9a-f]{64}$/i.test(k.messageKeyHex));
  cleaned.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return cleaned.slice(-50);
}

function headerKey(header) {
  return `${String(header?.ephemeralPublicKey || '')}:${Number(header?.messageIndex || 0)}`;
}

function cloneState(state) {
  return {
    rootKeyHex: String(state?.rootKeyHex || ''),
    sendingChainKeyHex: state?.sendingChainKeyHex ? String(state.sendingChainKeyHex) : null,
    receivingChainKeyHex: state?.receivingChainKeyHex ? String(state.receivingChainKeyHex) : null,
    messageIndex: Number(state?.messageIndex || 0),
    previousChainLength: Number(state?.previousChainLength || 0),
    localKeyPair: state?.localKeyPair
      ? {
          publicKeyBase64: String(state.localKeyPair.publicKeyBase64 || ''),
          privateKeyBase64: String(state.localKeyPair.privateKeyBase64 || ''),
        }
      : null,
    remotePublicKeyBase64: state?.remotePublicKeyBase64
      ? String(state.remotePublicKeyBase64)
      : null,
    sendingMessageIndex: Number(state?.sendingMessageIndex || 0),
    receivingMessageIndex: Number(state?.receivingMessageIndex || 0),
    skippedKeys: normalizeSkippedKeys(state?.skippedKeys).map((k) => ({
      header: k.header,
      messageKeyHex: k.messageKeyHex,
      createdAt: k.createdAt,
    })),
  };
}

export function symmetricRatchetStep(chainKeyHex) {
  const ck = String(chainKeyHex || '');
  if (!/^[0-9a-f]{64}$/i.test(ck)) throw new Error('INVALID_CHAIN_KEY');
  const messageKeyHex = hmacSha256(ck, 0x01);
  const nextChainKeyHex = hmacSha256(ck, 0x02);
  return { messageKeyHex, nextChainKeyHex };
}

export function dhRatchetStep({ rootKeyHex, dhOutput }) {
  const rk = String(rootKeyHex || '');
  if (!/^[0-9a-f]{64}$/i.test(rk)) throw new Error('INVALID_ROOT_KEY');
  const ikm = Buffer.isBuffer(dhOutput) ? dhOutput : Buffer.from(dhOutput || '');
  if (ikm.length === 0) throw new Error('INVALID_DH_OUTPUT');
  const out = hkdfSplit({ ikm, saltHex: rk, info: 'DR:DH', length: 64 });
  const newRootKeyHex = out.subarray(0, 32).toString('hex');
  const newChainKeyHex = out.subarray(32, 64).toString('hex');
  return { newRootKeyHex, newChainKeyHex };
}

export function initRatchetState({
  sharedKeyHex,
  isInitiator,
  localKeyPair,
  remotePublicKeyBase64,
}) {
  const rk = String(sharedKeyHex || '');
  if (!/^[0-9a-f]{64}$/i.test(rk)) throw new Error('INVALID_SHARED_KEY');
  if (!localKeyPair?.privateKeyBase64 || !localKeyPair?.publicKeyBase64) {
    throw new Error('INVALID_LOCAL_KEYPAIR');
  }
  if (!remotePublicKeyBase64) throw new Error('INVALID_REMOTE_PUBLIC_KEY');

  const dh = ecdhComputeSecret(localKeyPair.privateKeyBase64, remotePublicKeyBase64);
  const { newRootKeyHex } = dhRatchetStep({ rootKeyHex: rk, dhOutput: dh });
  const out = hkdfSplit({
    ikm: Buffer.from(newRootKeyHex, 'hex'),
    saltHex: '',
    info: 'DR:INIT',
    length: 64,
  });
  const ckA = out.subarray(0, 32).toString('hex');
  const ckB = out.subarray(32, 64).toString('hex');
  const sendingChainKeyHex = isInitiator ? ckA : ckB;
  const receivingChainKeyHex = isInitiator ? ckB : ckA;

  return cloneState({
    rootKeyHex: newRootKeyHex,
    sendingChainKeyHex,
    receivingChainKeyHex,
    messageIndex: 0,
    previousChainLength: 0,
    localKeyPair: {
      publicKeyBase64: String(localKeyPair.publicKeyBase64),
      privateKeyBase64: String(localKeyPair.privateKeyBase64),
    },
    remotePublicKeyBase64: String(remotePublicKeyBase64),
    sendingMessageIndex: 0,
    receivingMessageIndex: 0,
    skippedKeys: [],
  });
}

export function ratchetEncrypt({ ratchetState, plaintext }) {
  const st = cloneState(ratchetState);
  if (!st.sendingChainKeyHex) throw new Error('SENDING_CHAIN_NOT_INITIALIZED');

  const idx = st.sendingMessageIndex;
  const { messageKeyHex, nextChainKeyHex } = symmetricRatchetStep(st.sendingChainKeyHex);
  const enc = encryptAesGcm(plaintext, messageKeyHex);

  const ratchetHeader = {
    ephemeralPublicKey: st.localKeyPair?.publicKeyBase64 || null,
    messageIndex: idx,
    previousChainLength: st.previousChainLength,
  };

  st.sendingChainKeyHex = nextChainKeyHex;
  st.sendingMessageIndex = idx + 1;
  st.messageIndex = st.sendingMessageIndex;

  return {
    ciphertext: enc.ciphertext,
    iv: enc.iv,
    authTag: enc.authTag,
    ratchetHeader,
    nextRatchetState: st,
  };
}

function maybeDhRatchetForReceive(state, newRemotePublicKeyBase64) {
  const st = cloneState(state);
  const remoteChanged =
    newRemotePublicKeyBase64 &&
    st.remotePublicKeyBase64 &&
    String(newRemotePublicKeyBase64) !== String(st.remotePublicKeyBase64);
  if (!remoteChanged) return st;

  st.previousChainLength = st.sendingMessageIndex;
  st.sendingMessageIndex = 0;
  st.receivingMessageIndex = 0;

  const dh1 = ecdhComputeSecret(st.localKeyPair.privateKeyBase64, newRemotePublicKeyBase64);
  const step1 = dhRatchetStep({ rootKeyHex: st.rootKeyHex, dhOutput: dh1 });
  st.rootKeyHex = step1.newRootKeyHex;
  st.receivingChainKeyHex = step1.newChainKeyHex;

  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  st.localKeyPair = {
    publicKeyBase64: ecdh.getPublicKey().toString('base64'),
    privateKeyBase64: ecdh.getPrivateKey().toString('base64'),
  };
  st.remotePublicKeyBase64 = String(newRemotePublicKeyBase64);

  const dh2 = ecdhComputeSecret(st.localKeyPair.privateKeyBase64, newRemotePublicKeyBase64);
  const step2 = dhRatchetStep({ rootKeyHex: st.rootKeyHex, dhOutput: dh2 });
  st.rootKeyHex = step2.newRootKeyHex;
  st.sendingChainKeyHex = step2.newChainKeyHex;

  st.skippedKeys = normalizeSkippedKeys(st.skippedKeys);
  return st;
}

function storeSkippedKey(state, headerStr, messageKeyHex) {
  const st = cloneState(state);
  const now = new Date();
  const next = normalizeSkippedKeys([
    ...st.skippedKeys,
    { header: String(headerStr), messageKeyHex: String(messageKeyHex), createdAt: now },
  ]);
  st.skippedKeys = next;
  return st;
}

export function ratchetDecrypt({ ratchetState, encryptedMessage }) {
  const st0 = cloneState(ratchetState);
  const header = encryptedMessage?.ratchetHeader || {};
  const hk = headerKey(header);
  const eph = header?.ephemeralPublicKey ? String(header.ephemeralPublicKey) : null;

  const existingIdx = st0.skippedKeys.findIndex((k) => k.header === hk);
  if (existingIdx >= 0) {
    const entry = st0.skippedKeys[existingIdx];
    const remaining = st0.skippedKeys.filter((_, i) => i !== existingIdx);
    const plaintext = decryptAesGcm(encryptedMessage, entry.messageKeyHex);
    const nextRatchetState = cloneState({ ...st0, skippedKeys: remaining });
    return { plaintext, nextRatchetState };
  }

  let st = st0;
  if (eph && st.remotePublicKeyBase64 && eph !== st.remotePublicKeyBase64) {
    st = maybeDhRatchetForReceive(st, eph);
  }

  if (!st.receivingChainKeyHex) throw new Error('RECEIVING_CHAIN_NOT_INITIALIZED');
  const msgIndex = Number(header?.messageIndex || 0);
  if (msgIndex < st.receivingMessageIndex) {
    throw new Error('MESSAGE_KEY_NOT_AVAILABLE');
  }

  while (st.receivingMessageIndex < msgIndex) {
    const step = symmetricRatchetStep(st.receivingChainKeyHex);
    const skHeader = `${String(st.remotePublicKeyBase64 || '')}:${st.receivingMessageIndex}`;
    st = storeSkippedKey(st, skHeader, step.messageKeyHex);
    st.receivingChainKeyHex = step.nextChainKeyHex;
    st.receivingMessageIndex += 1;
  }

  const stepNow = symmetricRatchetStep(st.receivingChainKeyHex);
  const plaintext = decryptAesGcm(encryptedMessage, stepNow.messageKeyHex);
  st.receivingChainKeyHex = stepNow.nextChainKeyHex;
  st.receivingMessageIndex += 1;

  st.messageIndex = st.sendingMessageIndex;
  st.skippedKeys = normalizeSkippedKeys(st.skippedKeys);
  return { plaintext, nextRatchetState: st };
}
