import User from '../models/user.model.js';
import { cache } from '../config/redis.js';

export const isAdmin = async (req, res, next) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const cacheKey = `user:role:${userId}`;
    let role;
    let isBanned;
    try {
      const cached = await cache.get(cacheKey);
      if (cached && typeof cached === 'object') {
        role = cached.role;
        isBanned = cached.isBanned;
      }
    } catch {}

    if (role === undefined || isBanned === undefined) {
      const user = await User.findById(userId).select('role isBanned');
      if (!user) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
      }
      role = user.role;
      isBanned = user.isBanned;
      try {
        await cache.set(cacheKey, { role, isBanned }, 60);
      } catch {}
    }

    if (isBanned) {
      return res.status(403).json({ success: false, message: 'Account banned' });
    }

    if (role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden: Admins only' });
    }

    next();
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    if (user.isBanned) {
      return res.status(403).json({ success: false, message: 'Account banned' });
    }

    if (user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden: Admins only' });
    }

    next();
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};
