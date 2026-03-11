import User from '../models/user.model.js';

export const isAdmin = async (req, res, next) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const user = await User.findById(userId).select('role isBanned');
    if (!user) {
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
