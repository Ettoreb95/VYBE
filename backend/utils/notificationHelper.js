import { randomUUID } from 'node:crypto';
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
  eventId = null,
  jobId = null,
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

  // Identità della notifica = identità STABILE dell'evento applicativo (eventId,
  // generato una sola volta prima dell'enqueue) + destinatario. Non deriva dal
  // contatore BullMQ: due cicli di vita della coda con lo stesso jobId non
  // collidono, e due eventi applicativi distinti restano distinguibili.
  // `recipient` è nella chiave così un evento multi-destinatario produce una
  // notifica per destinatario senza sopprimerne di legittimi.
  // Compatibilità: un job legacy privo di eventId NON viene scartato, mantiene
  // l'identità job-scoped (una notifica per job).
  const dedupeKey = eventId
    ? `event:${eventId}:recipient:${receiverId}`
    : jobId != null
      ? `notification:${jobId}`
      : null;

  let notification;
  let alreadyPersisted = false;

  if (dedupeKey) {
    // Idempotenza sul job di origine: un retry dello stesso job BullMQ (retry
    // per errore transitorio o stall recovery) non deve produrre una seconda
    // notifica né un secondo evento realtime. Interazioni distinte generano
    // job distinti, quindi restano notifiche distinte.
    payload.dedupeKey = dedupeKey;
    try {
      const result = await Notification.updateOne(
        { dedupeKey },
        { $setOnInsert: payload },
        { upsert: true },
      );
      alreadyPersisted = (result.upsertedCount ?? 0) === 0;
    } catch (error) {
      // Scritture concorrenti sullo stesso dedupeKey: il vincolo unico decide.
      if (error?.code !== 11000) throw error;
      alreadyPersisted = true;
    }

    notification = await Notification.findOne({ dedupeKey });
    if (!notification) {
      throw new Error(`notifica con dedupeKey=${dedupeKey} non trovata dopo l'upsert`);
    }
  } else {
    notification = await Notification.create(payload);
  }

  if (alreadyPersisted) {
    // Già gestita in un tentativo precedente: niente doppio evento né doppio push.
    return notification;
  }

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
  // Identità stabile dell'evento applicativo, generata UNA SOLA VOLTA prima
  // dell'enqueue e propagata identica a retry, fallback e dedupeKey.
  eventId = randomUUID(),
) => {
  return withSpan('NotificationService.createNotification', async (span) => {
    if (span) {
      span.setAttribute('notification.type', String(type));
      span.setAttribute('notification.sender_id', String(senderId));
      span.setAttribute('notification.receiver_id', String(receiverId));
      span.setAttribute('notification.event_id', String(eventId));
    }
    if (!type || !senderId || !receiverId) return null;
    if (senderId.toString() === receiverId.toString()) return null;

    // Offload su BullMQ; fallback a persistenza diretta se la queue non è disponibile
    if (process.env.NODE_ENV === 'test') {
      return persistAndEmitNotification({ type, senderId, receiverId, refId, refModel, eventId });
    }
    try {
      const { enqueueNotification, notificationQueueDisabled } =
        await import('../queues/notificationQueue.js');
      // Queue mock (REDIS_DISABLED): nessun worker consumerebbe il job, quindi
      // l'enqueue "riuscirebbe" senza persistere nulla. Persistiamo direttamente.
      if (notificationQueueDisabled) {
        return persistAndEmitNotification({ type, senderId, receiverId, refId, refModel, eventId });
      }
      await enqueueNotification({ type, senderId, receiverId, refId, refModel, eventId });
      return null;
    } catch (_err) {
      return persistAndEmitNotification({ type, senderId, receiverId, refId, refModel, eventId });
    }
  });
};
