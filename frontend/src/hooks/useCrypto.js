import { useCallback, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import * as userApi from '../api/userApi';
import * as messagesApi from '../api/messages';
import {
  initCrypto,
  decryptPrivateKeyWithPassword,
  computeSharedKey,
  encryptMessage as encryptMessageUtil,
  decryptMessage as decryptMessageUtil,
} from '../utils/crypto';

function pickOtherParticipant(conversation, myUserId) {
  const participants = Array.isArray(conversation?.participants) ? conversation.participants : [];
  const other = participants.find((p) => String(p?._id || p?.id) !== String(myUserId));
  return other || null;
}

function extractPublicKeyBase64(user) {
  return user?.publicKeyBase64 || user?.publicKey || null;
}

export function useCrypto() {
  const { currentUser } = useSelector((state) => state.user);
  const [isReady, setIsReady] = useState(false);

  const privateKeyBase64Ref = useRef(null);
  const publicKeyBase64Ref = useRef(null);
  const conversationKeyCacheRef = useRef(new Map());
  const initPromiseRef = useRef(null);

  const ensureReady = useCallback(async () => {
    if (!initPromiseRef.current) {
      initPromiseRef.current = initCrypto();
    }
    await initPromiseRef.current;
  }, []);

  const initSession = useCallback(
    async (password) => {
      await ensureReady();

      const res = await userApi.getMyE2EKeys();
      const data = res?.data || res?.keys || res;
      const publicKeyBase64 = data?.publicKeyBase64 || data?.publicKey || null;
      const encryptedPrivateKey =
        data?.encryptedPrivateKey || data?.encryptedPrivateKeyWithPassword;

      if (!publicKeyBase64 || !encryptedPrivateKey?.ciphertext) {
        throw new Error('E2E_KEYS_NOT_REGISTERED');
      }

      const privateKeyBase64 = await decryptPrivateKeyWithPassword(encryptedPrivateKey, password);
      privateKeyBase64Ref.current = privateKeyBase64;
      publicKeyBase64Ref.current = publicKeyBase64;
      setIsReady(true);
      return { publicKeyBase64 };
    },
    [ensureReady],
  );

  const getConversationKey = useCallback(
    async (conversationId) => {
      await ensureReady();
      const cid = String(conversationId || '');
      if (!cid) throw new Error('CONVERSATION_ID_REQUIRED');
      if (!privateKeyBase64Ref.current) throw new Error('E2E_SESSION_NOT_INITIALIZED');

      const cached = conversationKeyCacheRef.current.get(cid);
      if (cached) return cached;

      const convRes = await messagesApi.getConversations();
      const conversations = convRes?.data || convRes?.conversations || convRes || [];
      const conversation = Array.isArray(conversations)
        ? conversations.find((c) => String(c?._id || c?.id) === cid)
        : null;
      if (!conversation) throw new Error('CONVERSATION_NOT_FOUND');

      const other = pickOtherParticipant(conversation, currentUser?._id || currentUser?.id);
      const otherPublicKeyBase64 = extractPublicKeyBase64(other);
      if (!otherPublicKeyBase64) throw new Error('REMOTE_PUBLIC_KEY_MISSING');

      const sharedKeyBase64 = await computeSharedKey(
        privateKeyBase64Ref.current,
        otherPublicKeyBase64,
      );

      conversationKeyCacheRef.current.set(cid, sharedKeyBase64);
      return sharedKeyBase64;
    },
    [ensureReady, currentUser],
  );

  const encryptMessage = useCallback(
    async (plaintext, conversationKeyBase64) => {
      await ensureReady();
      return encryptMessageUtil(plaintext, conversationKeyBase64);
    },
    [ensureReady],
  );

  const decryptMessage = useCallback(
    async (encrypted, conversationKeyBase64) => {
      await ensureReady();
      return decryptMessageUtil(encrypted, conversationKeyBase64);
    },
    [ensureReady],
  );

  const api = useMemo(
    () => ({
      isReady,
      initSession,
      getConversationKey,
      encryptMessage,
      decryptMessage,
    }),
    [isReady, initSession, getConversationKey, encryptMessage, decryptMessage],
  );

  return api;
}

export default useCrypto;
