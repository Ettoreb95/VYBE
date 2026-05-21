import Post from '../../models/post.model.js';
import User from '../../models/user.model.js';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import { invalidatePattern as invalidateCachePattern } from '../../utils/cache.js';
import { deleteFromCloudinary } from '../../services/media.service.js';

/**
 * GET /api/posts/:id
 * Recupera un singolo post per ID
 */
export const getPost = async (req, res, next) => {
  try {
    const { id } = req.params;
    const post = await Post.findById(id)
      .populate('author', 'username avatar verified')
      .populate('likes', '_id')
      .lean();

    if (!post) return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));

    return res.status(200).json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/posts/:id
 * Modifica il contenuto di un post (solo autore)
 */
export const updatePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const { content } = req.body;

    const post = await Post.findById(id);
    if (!post) return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));

    if (post.author.toString() !== userId) {
      return next(new AppError('Forbidden: not the author', 403, ErrorCodes.FORBIDDEN));
    }

    post.content = content ?? post.content;
    post.editedAt = new Date();
    await post.save();

    await invalidateCachePattern(`feed:*`);

    return res.status(200).json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/posts/:id
 * Elimina un post (autore o admin)
 */
export const deletePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const post = await Post.findById(id);
    if (!post) return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));

    const user = await User.findById(userId).select('role').lean();
    const isAuthor = post.author.toString() === userId;
    const isAdmin = user?.role === 'admin';

    if (!isAuthor && !isAdmin) {
      return next(new AppError('Forbidden', 403, ErrorCodes.FORBIDDEN));
    }

    // Rimuovi media da Cloudinary se presente
    if (post.mediaUrl && post.mediaPublicId) {
      await deleteFromCloudinary(post.mediaPublicId).catch(() => {});
    }

    await post.deleteOne();
    await invalidateCachePattern(`feed:*`);

    return res.status(200).json({ success: true, message: 'Post deleted' });
  } catch (error) {
    next(error);
  }
};
