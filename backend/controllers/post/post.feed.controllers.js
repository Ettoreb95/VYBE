import Post from '../../models/post.model.js';
import User from '../../models/user.model.js';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import { cache } from '../../config/redis.js';

export const getFollowingPosts = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const cursor = req.query.cursor || null;

    const userId = req.userId;
    const user = await User.findById(userId);

    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    const following = user.following;
    let filter = { author: { $in: following }, status: 'published' };

    if (cursor) {
      filter = { ...filter, _id: { $lt: cursor } };
    }

    const posts = await Post.find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .populate('author', 'username profileImage')
      .populate({
        path: 'comments',
        options: { sort: { createdAt: -1 }, limit: 2 },
        populate: { path: 'author', select: 'username profileImage' },
      })
      .lean();

    const hasMore = posts.length > limit;
    if (hasMore) posts.pop();
    const nextCursor = hasMore ? posts[posts.length - 1]._id : null;

    const processedPosts = posts.map((post) => ({
      ...post,
      likesCount: post.likes ? post.likes.length : 0,
      isLikedByMe: post.likes
        ? post.likes.some((id) => id.toString() === userId.toString())
        : false,
      recentLikes: post.likes ? post.likes.slice(-3) : [],
      likes: undefined,
    }));

    res.status(200).json({
      success: true,
      posts: processedPosts,
      nextCursor,
      hasMore,
    });
  } catch (error) {
    next(error);
  }
};

export const getTopInteractionsPosts = async (req, res, next) => {
  try {
    const userId = req.userId;
    const cacheKey = `top_posts:${userId}`;
    const cached = await cache.get(cacheKey);
    if (cached) {
      return res.status(200).json({ success: true, posts: cached, fromCache: true });
    }
    const user = await User.findById(userId);

    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    const following = user.following;

    const posts = await Post.aggregate([
      { $match: { author: { $in: following } } },
      {
        $addFields: {
          likesCount: { $size: '$likes' },
          commentsCount: { $size: '$comments' },
          interactionScore: { $add: [{ $size: '$likes' }, { $size: '$comments' }] },
        },
      },
      { $sort: { interactionScore: -1 } },
      { $limit: 20 },
    ]);

    const populatedPosts = await Post.populate(posts, [
      { path: 'author', select: 'username profileImage' },
      {
        path: 'comments',
        options: { sort: { createdAt: -1 }, limit: 2 },
        populate: { path: 'author', select: 'username profileImage' },
      },
    ]);

    const processedPosts = populatedPosts.map((post) => ({
      ...post,
      isLikedByMe: post.likes.some((id) => id.toString() === userId.toString()),
      recentLikes: post.likes.slice(-3),
      likes: undefined,
    }));

    await cache.set(cacheKey, processedPosts, 60);
    res.status(200).json({
      success: true,
      posts: processedPosts,
    });
  } catch (error) {
    next(error);
  }
};

export const searchPosts = async (req, res, next) => {
  try {
    const { q, cursor } = req.query;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);

    if (!q || q.trim().length < 2) {
      return next(
        new AppError('Query must be at least 2 characters', 400, ErrorCodes.VALIDATION_ERROR),
      );
    }

    const filter = { $text: { $search: q.trim() } };

    if (cursor) {
      filter._id = { $lt: cursor };
    }

    const posts = await Post.find(filter, { score: { $meta: 'textScore' } })
      .sort({ score: { $meta: 'textScore' }, _id: -1 })
      .limit(limit + 1)
      .populate('author', 'username profileImage')
      .lean();

    const hasMore = posts.length > limit;
    if (hasMore) posts.pop();
    const nextCursor = hasMore ? posts[posts.length - 1]._id : null;

    return res.status(200).json({
      success: true,
      posts,
      nextCursor,
      hasMore,
      query: q,
    });
  } catch (error) {
    next(error);
  }
};
