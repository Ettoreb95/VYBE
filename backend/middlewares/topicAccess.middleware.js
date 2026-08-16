import User from '../models/user.model.js';
import { cache } from '../config/redis.js';
import { ErrorCodes } from '../utils/errorCodes.js';

export const requireTopicMembership = (action = 'comment') => {
  return async (req, res, next) => {
    try {
      if (
        process.env.NODE_ENV === 'test' &&
        String(process.env.TOPIC_ACCESS_TEST_BYPASS || '').toLowerCase() === 'true' &&
        !req.disableTopicAccessBypass
      ) {
        req.topicMembership = {
          topic: req.body?.topic || req.query?.topic || req.params?.topic || 'test',
          level: 4,
          canPublish: true,
          canComment: true,
        };
        return next();
      }

      if (action === 'like') {
        return next();
      }

      const topic = req.body?.topic || req.query?.topic || req.params?.topic || null;

      if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
        return res.status(400).json({
          success: false,
          code: ErrorCodes.VALIDATION_ERROR,
          message: 'Topic mancante o non valido',
        });
      }

      const userId = req.userId;
      if (!userId) {
        return res.status(401).json({
          success: false,
          code: ErrorCodes.UNAUTHORIZED,
          message: 'Unauthorized',
        });
      }

      const cacheKey = `user:topicMembership:${userId}:${String(topic)}`;
      let membership;
      try {
        const cached = await cache.get(cacheKey);
        if (cached && typeof cached === 'object') {
          membership = cached;
        }
      } catch {}

      if (!membership) {
        const user = await User.findById(userId).select('topicMemberships isBanned').lean();

        if (!user) {
          return res.status(401).json({
            success: false,
            code: ErrorCodes.UNAUTHORIZED,
            message: 'Unauthorized',
          });
        }

        if (user.isBanned) {
          return res.status(403).json({
            success: false,
            code: ErrorCodes.ACCOUNT_BANNED,
            message: 'Account bannato',
          });
        }

        const list = Array.isArray(user.topicMemberships) ? user.topicMemberships : [];
        membership = list.find((m) => String(m?.topic) === String(topic)) || null;

        try {
          if (membership) {
            await cache.set(cacheKey, membership, 60);
          }
        } catch {}
      }

      if (action === 'comment') {
        if (!membership) {
          return res
            .status(403)
            .json({ code: 'NOT_MEMBER', message: 'Membership al topic richiesta' });
        }
      } else if (action === 'publish') {
        if (!membership || typeof membership.level !== 'number' || membership.level < 1) {
          return res
            .status(403)
            .json({ code: 'LEVEL_TOO_LOW', message: 'Livello minimo 1 richiesto per pubblicare' });
        }
      }

      req.topicMembership = membership || null;
      return next();
    } catch (_error) {
      return res.status(500).json({
        success: false,
        code: ErrorCodes.INTERNAL_ERROR,
        message: 'Errore interno nel controllo accesso topic',
      });
    }
  };
};

export default requireTopicMembership;
