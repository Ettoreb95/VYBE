import Post from '../../models/post.model.js';
import User from '../../models/user.model.js';
import Follow from '../../models/follow.model.js';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import { cache } from '../../config/redis.js';
import Like from '../../models/like.model.js';
import { buildVisibilityFilter } from '../../utils/visibility.js';

export const getFollowingPosts = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const cursor = req.query.cursor || null;

    const userId = req.userId;
    const user = await User.findById(userId);

    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    const followDocs = await Follow.find({ follower: userId }).select('following').lean();
    const following = followDocs.map((f) => f.following);
    const visibilityFilter = await buildVisibilityFilter(userId);
    let filter = {
      $and: [{ author: { $in: following }, status: 'published' }, visibilityFilter],
    };

    if (cursor) {
      filter = { $and: [filter, { _id: { $lt: cursor } }] };
    }

    const posts = await Post.find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .populate('author', 'username profileImage')
      .populate({
        path: 'integrationSourcePost',
        select: 'title content createdAt author',
        populate: { path: 'author', select: 'username profileImage' },
      })
      .populate({
        path: 'comments',
        options: { sort: { createdAt: -1 }, limit: 2 },
        populate: { path: 'author', select: 'username profileImage' },
      })
      .lean();

    const hasMore = posts.length > limit;
    if (hasMore) posts.pop();
    const nextCursor = hasMore ? posts[posts.length - 1]._id : null;

    const processedPosts = await Promise.all(
      posts.map(async (post) => {
        const [likesCount, likedByMe, recentLikeDocs] = await Promise.all([
          Like.countDocuments({ post: post._id }),
          Like.exists({ liker: userId, post: post._id }),
          Like.find({ post: post._id })
            .sort({ createdAt: -1 })
            .limit(3)
            .populate('liker', 'username profileImage')
            .lean(),
        ]);
        const recentLikes = recentLikeDocs.map((d) => d.liker).filter(Boolean);
        return {
          ...post,
          likesCount,
          isLikedByMe: Boolean(likedByMe),
          recentLikes,
          likes: undefined,
        };
      }),
    );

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

    const followDocs = await Follow.find({ follower: userId }).select('following').lean();
    const following = followDocs.map((f) => f.following);

    const visibilityFilter = await buildVisibilityFilter(userId);
    const candidates = await Post.find({
      $and: [{ author: { $in: following }, status: 'published' }, visibilityFilter],
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('author', 'username profileImage')
      .populate({
        path: 'integrationSourcePost',
        select: 'title content createdAt author',
        populate: { path: 'author', select: 'username profileImage' },
      })
      .populate({
        path: 'comments',
        options: { sort: { createdAt: -1 }, limit: 2 },
        populate: { path: 'author', select: 'username profileImage' },
      })
      .lean();
    const withScores = await Promise.all(
      candidates.map(async (post) => {
        const [likesCount] = await Promise.all([Like.countDocuments({ post: post._id })]);
        const commentsCount = Array.isArray(post.comments) ? post.comments.length : 0;
        return { post, interactionScore: likesCount + commentsCount, likesCount };
      }),
    );
    withScores.sort((a, b) => b.interactionScore - a.interactionScore);
    const topPosts = withScores.slice(0, 20).map((x) => x.post);
    const processedPosts = await Promise.all(
      topPosts.map(async (post) => {
        const [likedByMe, recentLikeDocs] = await Promise.all([
          Like.exists({ liker: userId, post: post._id }),
          Like.find({ post: post._id })
            .sort({ createdAt: -1 })
            .limit(3)
            .populate('liker', 'username profileImage')
            .lean(),
        ]);
        const recentLikes = recentLikeDocs.map((d) => d.liker).filter(Boolean);
        return {
          ...post,
          isLikedByMe: Boolean(likedByMe),
          recentLikes,
          likes: undefined,
        };
      }),
    );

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

    const visibilityFilter = await buildVisibilityFilter(req.userId);
    const filter = {
      $and: [{ $text: { $search: q.trim() } }, visibilityFilter],
    };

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
