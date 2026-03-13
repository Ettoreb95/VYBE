import Notification from '../models/notification.model.js';
import { getSocketIds } from '../socketHandlers/presenceHandler.js';
import { cache } from '../config/redis.js';

const DEFAULT_MESSAGES = {
  like: 'ha messo Mi Piace al tuo post',
  comment: 'ha commentato il tuo post',
  follow: 'ha iniziato a seguirti',
  mention: 'ti ha menzionato',
  message: 'ti ha inviato un messaggio',
  reply: 'ha risposto al tuo commento',
};

export const createNotification = async (
  type,
  senderId,
  receiverId,
  refId = null,
  refModel = null,
) => {
  if (!type || !senderId || !receiverId) return null;
  if (senderId.toString() === receiverId.toString()) return null;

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
    const targets = getSocketIds(receiverId?.toString?.() || receiverId);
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
      for (const sid of targets) {
        io.to(sid).emit('newNotification', eventPayload);
      }
    }
  } catch (_) {}

  return notification;
};
