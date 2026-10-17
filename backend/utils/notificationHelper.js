import Notification from '../models/notification.model.js';
import { emitToUserRoom, getUserSocketIds } from '../socketHandlers/presenceHandler.js';
import { cache } from '../config/redis.js';
import { withSpan } from '../monitoring/tracing-config.js';

const DEFAULT_MESSAGES = {
  like: 'ha messo Mi Piace al tuo post',
  comment: 'ha commentato il tuo post',
  follow: 'ha iniziato a seguirti',
  mention: 'ti ha menzionato',
  message: 'ti ha inviato un messaggio',
  reply: 'ha risposto al tuo commento',
};

export async function persistAndEmitNotification({
  type,
  senderId,
  receiverId,
  refId = null,
  refModel = null,
}) {
  const payload = {
    recipient: receiverId,
    sender: senderId,
    type,
    message: DEFAULT_MESSAGES[type] || '',
  };

  if (refId && refModel) {
    payload.ref = refId;
    payload.refModel = refModel;
  }

  const notification = await Notification.create(payload);

  try {
    try {
      await cache.del(`notif_count:${receiverId}`);
    } catch {}
    const normalizedReceiverId = receiverId?.toString?.() || receiverId;
    const targets = await getUserSocketIds(normalizedReceiverId);
    if (targets.length > 0) {
      const { io } = await import('../socketServer.js');
      const eventPayload = {
        _id: notification._id,
        recipient: notification.recipient,
        sender: notification.sender,
        type: notification.type,
        message: notification.message,
        read: notification.read,
        ref: notification.ref || null,
        refModel: notification.refModel || null,
        createdAt: notification.createdAt,
      };
      emitToUserRoom(io, normalizedReceiverId, 'newNotification', eventPayload);
    }
    if (targets.length === 0 && ['follow', 'like', 'message'].includes(String(type || ''))) {
      try {
        const { sendNotification } = await import('../services/push.service.js');
        const url = type === 'message' ? '/messages' : '/notifications';
        await sendNotification(receiverId, {
          title: 'VYBE',
          body: notification.message || 'Nuova notifica',
          icon: '/pwa-192x192.png',
          url,
        });
      } catch (_err) {
        void _err;
      }
    }
  } catch (_) {}

  return notification;
}

export const createNotification = async (
  type,
  senderId,
  receiverId,
  refId = null,
  refModel = null,
) => {
  return withSpan('NotificationService.createNotification', async (span) => {
    if (span) {
      span.setAttribute('notification.type', String(type));
      span.setAttribute('notification.sender_id', String(senderId));
      span.setAttribute('notification.receiver_id', String(receiverId));
    }
    if (!type || !senderId || !receiverId) return null;
    if (senderId.toString() === receiverId.toString()) return null;

    // Offload su BullMQ; fallback a persistenza diretta se la queue non è disponibile
    if (process.env.NODE_ENV === 'test') {
      return persistAndEmitNotification({ type, senderId, receiverId, refId, refModel });
    }
    try {
      const { enqueueNotification, notificationQueueDisabled } = await import(
        '../queues/notificationQueue.js'
      );
      // Queue mock (REDIS_DISABLED): nessun worker consumerebbe il job, quindi
      // l'enqueue "riuscirebbe" senza persistere nulla. Persistiamo direttamente.
      if (notificationQueueDisabled) {
        return persistAndEmitNotification({ type, senderId, receiverId, refId, refModel });
      }
      await enqueueNotification({ type, senderId, receiverId, refId, refModel });
      return null;
    } catch (_err) {
      return persistAndEmitNotification({ type, senderId, receiverId, refId, refModel });
    }
  });
};
