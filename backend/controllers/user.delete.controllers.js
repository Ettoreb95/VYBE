import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import Comment from '../models/comment.model.js';
import Notification from '../models/notification.model.js';
import Conversation from '../models/conversation.model.js';
import Message from '../models/message.model.js';
import logger from '../utils/logger.js';
import { clearAuthCookies } from '../utils/cookie.helper.js';
import { syncUserDelete, syncPostDelete } from '../utils/searchSync.js';

export const deleteAccount = async (req, res, next) => {
  try {
    const userId = req.userId;

    // 1. Elimina tutti i post dell'utente (raccogli IDs per sync Meili)
    const userPosts = await Post.find({ author: userId }).select('_id');
    await Post.deleteMany({ author: userId });
    for (const p of userPosts) {
      try {
        await syncPostDelete(p._id);
      } catch {}
    }

    // 2. Elimina tutti i commenti dell'utente
    await Comment.deleteMany({ author: userId });

    // 3. Rimuovi like dell'utente da post e commenti
    await Post.updateMany({}, { $pull: { likes: userId, shares: userId } });
    await Comment.updateMany({}, { $pull: { likes: userId } });

    // 4. Elimina notifiche inviate/ricevute
    await Notification.deleteMany({ $or: [{ recipient: userId }, { sender: userId }] });

    // 5. Elimina messaggi dell'utente
    await Message.deleteMany({ sender: userId });

    // 6. Rimuovi utente dalle conversazioni (soft: lascia il messaggio ma anonimizza)
    await Conversation.updateMany({ participants: userId }, { $pull: { participants: userId } });

    // 7. Rimuovi dai followers/following di altri utenti
    await User.updateMany(
      {},
      {
        $pull: {
          followers: userId,
          following: userId,
          pendingFollowRequests: { user: userId },
        },
      },
    );

    // 8. Elimina l'utente + rimozione da Meilisearch
    await User.findByIdAndDelete(userId);
    try {
      await syncUserDelete(userId);
    } catch {}

    // 9. Pulisci cookie
    clearAuthCookies(res);

    logger.info(`Account deleted: ${userId}`);

    return res.status(200).json({
      success: true,
      message: 'Account deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};
