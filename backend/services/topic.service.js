import User from '../models/user.model.js';
import { cache } from '../config/redis.js';
import { ErrorCodes } from '../utils/errorCodes.js';

// Un utente che entra in un topic per la prima volta è "Partecipante attivo"
// (level 1): è il livello minimo richiesto da requireTopicMembership('publish').
const JOIN_LEVEL = 1;

/** Normalizza il topic mantenendo il match esatto usato dal middleware. */
export function normalizeTopic(topic) {
  return typeof topic === 'string' ? topic.trim() : '';
}

/**
 * Self-join a un topic: crea la membership con level 1 se assente.
 * Idempotente: se la membership esiste già viene restituita invariata
 * (non sovrascrive un livello eventualmente ricalcolato dal reputation service).
 */
export async function joinTopicService({ userId, topic }) {
  const normalized = normalizeTopic(topic);

  if (!normalized) {
    return {
      statusCode: 400,
      body: {
        success: false,
        code: ErrorCodes.VALIDATION_ERROR,
        message: 'Topic mancante o non valido',
      },
    };
  }

  const user = await User.findById(userId).select('topicMemberships isBanned').lean();

  if (!user) {
    return {
      statusCode: 401,
      body: { success: false, code: ErrorCodes.UNAUTHORIZED, message: 'Unauthorized' },
    };
  }

  if (user.isBanned) {
    return {
      statusCode: 403,
      body: { success: false, code: ErrorCodes.ACCOUNT_BANNED, message: 'Account bannato' },
    };
  }

  const memberships = Array.isArray(user.topicMemberships) ? user.topicMemberships : [];
  let membership = memberships.find((m) => String(m?.topic) === normalized) || null;

  if (!membership) {
    // $push condizionato: atomico e idempotente anche in caso di join concorrenti.
    await User.updateOne(
      { _id: userId, 'topicMemberships.topic': { $ne: normalized } },
      {
        $push: {
          topicMemberships: { topic: normalized, level: JOIN_LEVEL, joinedAt: new Date() },
        },
      },
    );

    const fresh = await User.findById(userId).select('topicMemberships').lean();
    membership =
      (fresh?.topicMemberships || []).find((m) => String(m?.topic) === normalized) || null;
  }

  // Il middleware cachea la membership per topic: senza invalidazione una join
  // seguita immediatamente da una publish potrebbe leggere uno stato stantio.
  try {
    await cache.del(`user:topicMembership:${userId}:${normalized}`);
  } catch {}

  return {
    statusCode: 200,
    body: {
      success: true,
      message: 'Membership al topic attiva',
      data: { topic: normalized, membership },
    },
  };
}

export default { joinTopicService, normalizeTopic };
