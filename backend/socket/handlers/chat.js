import Conversation from '../../models/conversation.model.js';
import { decryptConversationKey, decryptMessage as decMsg } from '../../utils/crypto.js';
import logger from '../../utils/logger.js';

export const registerChatHandlers = (socket, io, userId) => {
  socket.on('sendMessage', async (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;

      let outPayload = { ...payload, from: userId };
      const convId = payload?.conversationId || payload?.message?.conversationId;
      const encryptedContent = payload?.message?.content;

      if (convId && encryptedContent?.ciphertext) {
        try {
          const conv = await Conversation.findById(convId).select('encryptedKey keyVersion');
          if (!conv?.encryptedKey?.ciphertext) {
            socket.emit('message:error', {
              code: 'E2E_KEY_UNAVAILABLE',
              message: 'Impossibile cifrare il messaggio. Riprova.',
            });
            return;
          }

          const conversationKey = decryptConversationKey(conv.encryptedKey, conv.keyVersion);
          const text = decMsg(
            encryptedContent.ciphertext,
            encryptedContent.iv,
            encryptedContent.authTag,
            conversationKey,
          );

          outPayload = {
            ...outPayload,
            conversationId: convId,
            message: {
              ...(payload.message || {}),
              text,
            },
          };
        } catch (err) {
          if (String(err?.message || '').startsWith('E2E_KEY_UNAVAILABLE')) {
            socket.emit('message:error', {
              code: 'E2E_KEY_UNAVAILABLE',
              message: 'Impossibile cifrare il messaggio. Riprova.',
            });
            return;
          }

          logger.warn('Socket handler error', { event: 'sendMessage', error: err.message });
        }
      }

      io.to(String(to)).emit('sendMessage', outPayload);
    } catch (err) {
      if (String(err?.message || '').startsWith('E2E_KEY_UNAVAILABLE')) {
        socket.emit('message:error', {
          code: 'E2E_KEY_UNAVAILABLE',
          message: 'Impossibile cifrare il messaggio. Riprova.',
        });
        return;
      }

      logger.warn('Socket handler error', { event: 'sendMessage', error: err.message });
    }
  });

  socket.on('messageRead', (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;

      io.to(String(to)).emit('messageRead', {
        ...payload,
        from: userId,
      });
    } catch {}
  });

  socket.on('typing', (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;

      io.to(String(to)).emit('typing', { ...payload, from: userId });
    } catch (err) {
      logger.warn('Socket handler error', { event: 'typing', error: err.message });
    }
  });

  socket.on('stopTyping', (payload) => {
    try {
      const to = payload?.to;
      if (!to) return;

      io.to(String(to)).emit('stopTyping', { ...payload, from: userId });
    } catch {}
  });
};
