import Post from '../models/post.model.js';
import Like from '../models/like.model.js';
import escapeStringRegexp from 'escape-string-regexp';
import UserThreadStatus from '../models/userThreadStatus.model.js';
import User from '../models/user.model.js';
import Follow from '../models/follow.model.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import { cursorPaginate } from '../utils/cursorPagination.js';

// Get threads user is subscribed to (commented or author)
export const getSubscribedThreads = async (req, res, next) => {
  try {
    const userId = req.userId;
    const cursor = req.query.cursor || null;
    const limit = parseInt(req.query.limit) || 20;

    // Find subscribed thread statuses (excluding hidden)
    const statuses = await UserThreadStatus.find({
      user: userId,
      isSubscribed: true,
      isHidden: false,
    })
      .select('post lastReadAt')
      .lean();

    const postIds = statuses.map((s) => s.post);
    const lastReadMap = statuses.reduce((acc, s) => {
      acc[s.post.toString()] = s.lastReadAt;
      return acc;
    }, {});

    const {
      data: threads,
      nextCursor,
      hasMore,
    } = await cursorPaginate(
      Post,
      { _id: { $in: postIds } },
      {
        cursor,
        limit,
        sort: { updatedAt: -1 },
        populate: [{ path: 'author', select: 'username profileImage' }],
      },
    );

    // Recupera l'ultimo commento via aggregation ($lookup) per evitare populate pesante
    const postIdsArr = threads.map((t) => t._id);
    const lastCommentsAgg = await Post.aggregate([
      { $match: { _id: { $in: postIdsArr } } },
      {
        $lookup: {
          from: 'comments',
          let: { postId: '$_id' },
          pipeline: [
            { $match: { $expr: { $eq: ['$post', '$$postId'] }, deletedAt: { $exists: false } } },
            { $sort: { createdAt: -1 } },
            { $limit: 1 },
            {
              $lookup: {
                from: 'users',
                localField: 'author',
                foreignField: '_id',
                as: 'author',
              },
            },
            { $unwind: { path: '$author', preserveNullAndEmptyArrays: true } },
            {
              $project: {
                _id: 1,
                post: 1,
                content: 1,
                createdAt: 1,
                author: {
                  _id: '$author._id',
                  username: '$author.username',
                  profileImage: '$author.profileImage',
                },
              },
            },
          ],
          as: 'lastComment',
        },
      },
      { $project: { _id: 1, lastComment: 1 } },
    ]);
    const lastCommentMap = new Map(
      lastCommentsAgg.map((d) => [d._id.toString(), (d.lastComment && d.lastComment[0]) || null]),
    );

    // Add unread status
    const processedThreads = threads.map((thread) => {
      const lastRead = lastReadMap[thread._id.toString()] || new Date(0);
      const isUnread = new Date(thread.updatedAt) > new Date(lastRead);

      return {
        ...thread,
        isUnread,
        lastActivityAt: thread.updatedAt,
        lastComment: lastCommentMap.get(thread._id.toString()) || null,
        comments: undefined,
      };
    });

    res.status(200).json({
      success: true,
      threads: processedThreads,
      nextCursor,
      hasMore,
    });
  } catch (error) {
    next(error);
  }
};

// Get threads from friends (following)
export const getFriendThreads = async (req, res, next) => {
  try {
    const userId = req.userId;
    const cursor = req.query.cursor || null;
    const limit = parseInt(req.query.limit) || 20;

    const user = await User.findById(userId);
    if (!user) return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));

    const followDocs = await Follow.find({ follower: userId }).select('following').lean();
    const following = followDocs.map((f) => f.following);

    const {
      data: threads,
      nextCursor,
      hasMore,
    } = await cursorPaginate(
      Post,
      { author: { $in: following } },
      {
        cursor,
        limit,
        sort: { updatedAt: -1 },
        populate: [
          { path: 'author', select: 'username profileImage' },
          {
            path: 'comments',
            options: { sort: { createdAt: -1 }, limit: 1 },
            populate: { path: 'author', select: 'username' },
          },
        ],
      },
    );

    // Check read status for these threads (optional, but good for UX)
    // We only check if there is a status entry
    const threadIds = threads.map((t) => t._id);
    const statuses = await UserThreadStatus.find({
      user: userId,
      post: { $in: threadIds },
    }).lean();

    const lastReadMap = statuses.reduce((acc, s) => {
      acc[s.post.toString()] = s.lastReadAt;
      return acc;
    }, {});

    const processedThreads = threads.map((thread) => {
      const lastRead = lastReadMap[thread._id.toString()] || new Date(0);
      const isUnread = new Date(thread.updatedAt) > new Date(lastRead);

      return {
        ...thread,
        isUnread,
        lastActivityAt: thread.updatedAt,
        lastComment: thread.comments[0] || null,
      };
    });

    res.status(200).json({
      success: true,
      threads: processedThreads,
      nextCursor,
      hasMore,
    });
  } catch (error) {
    next(error);
  }
};

export const markThreadAsRead = async (req, res, next) => {
  try {
    const { threadId } = req.params;
    const userId = req.userId;

    await UserThreadStatus.findOneAndUpdate(
      { user: userId, post: threadId },
      { lastReadAt: new Date() },
      { upsert: true, new: true },
    );

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
};

export const hideThread = async (req, res, next) => {
  try {
    const { threadId } = req.params;
    const userId = req.userId;

    await UserThreadStatus.findOneAndUpdate(
      { user: userId, post: threadId },
      { isHidden: true },
      { upsert: true, new: true },
    );

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
};

export const unhideThread = async (req, res, next) => {
  try {
    const { threadId } = req.params;
    const userId = req.userId;

    await UserThreadStatus.findOneAndUpdate(
      { user: userId, post: threadId },
      { isHidden: false },
      { new: true },
    );

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
};

// New: Subscribed threads by Engagement Score
export const getSubscribedThreadsByEngagement = async (req, res, next) => {
  try {
    const userId = req.userId;
    const cursor = req.query.cursor || null;
    const limit = parseInt(req.query.limit) || 50; // Max 50 per user request

    // Get subscribed post IDs
    const statuses = await UserThreadStatus.find({
      user: userId,
      isSubscribed: true,
      isHidden: false,
    })
      .select('post lastReadAt')
      .lean();

    const postIds = statuses.map((s) => s.post);
    const lastReadMap = statuses.reduce((acc, s) => {
      acc[s.post.toString()] = s.lastReadAt;
      return acc;
    }, {});

    const {
      data: threads,
      nextCursor,
      hasMore,
    } = await cursorPaginate(
      Post,
      { _id: { $in: postIds } },
      {
        cursor,
        limit,
        sort: { engagementScore: -1, createdAt: -1 },
        populate: [
          { path: 'author', select: 'username profileImage' },
          {
            path: 'comments',
            options: { sort: { createdAt: -1 }, limit: 1 },
            populate: { path: 'author', select: 'username' },
          },
        ],
      },
    );

    const processedThreads = threads.map((thread) => {
      const lastRead = lastReadMap[thread._id.toString()] || new Date(0);
      const isUnread = new Date(thread.updatedAt) > new Date(lastRead);

      return {
        ...thread,
        isUnread,
        lastActivityAt: thread.updatedAt,
        lastComment: thread.comments[0] || null,
      };
    });

    res.status(200).json({
      success: true,
      threads: processedThreads,
      nextCursor,
      hasMore,
    });
  } catch (error) {
    next(error);
  }
};

// New: Friends Content with filters
export const getFriendsContent = async (req, res, next) => {
  try {
    const userId = req.userId;
    if (!userId) return next(new AppError('Unauthorized', 401, ErrorCodes.UNAUTHORIZED));
    const cursor = req.query.cursor || null;
    const limit = Math.min(parseInt(req.query.limit) || 20, 30);
    const { timeRange } = req.query; // e.g., '7d', '30d'

    const user = await User.findById(userId);
    if (!user) return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));

    const followDocs = await Follow.find({ follower: userId }).select('following').lean();
    const following = followDocs.map((f) => f.following);

    const query = { author: { $in: following } };

    if (timeRange) {
      const now = new Date();
      const startDate = new Date();
      if (timeRange === '7d') startDate.setDate(now.getDate() - 7);
      else if (timeRange === '30d') startDate.setDate(now.getDate() - 30);

      if (timeRange !== 'all') {
        query.createdAt = { $gte: startDate };
      }
    }

    const {
      data: threads,
      nextCursor,
      hasMore,
    } = await cursorPaginate(Post, query, {
      cursor,
      limit,
      sort: { createdAt: -1 },
      populate: [
        { path: 'author', select: 'username profileImage' },
        {
          path: 'comments',
          options: { sort: { createdAt: -1 }, limit: 1 },
          populate: { path: 'author', select: 'username' },
        },
      ],
    });

    // Check read status
    const threadIds = threads.map((t) => t._id);
    const statuses = await UserThreadStatus.find({
      user: userId,
      post: { $in: threadIds },
    }).lean();

    const lastReadMap = statuses.reduce((acc, s) => {
      acc[s.post.toString()] = s.lastReadAt;
      return acc;
    }, {});

    const processedThreads = threads.map((thread) => {
      const lastRead = lastReadMap[thread._id.toString()] || new Date(0);
      const isUnread = new Date(thread.updatedAt) > new Date(lastRead);

      return {
        ...thread,
        isUnread,
        lastActivityAt: thread.updatedAt,
        lastComment: thread.comments[0] || null,
      };
    });

    res.status(200).json({
      success: true,
      threads: processedThreads,
      nextCursor,
      hasMore,
    });
  } catch (error) {
    next(error);
  }
};

// Search threads
export const searchThreads = async (req, res, next) => {
  try {
    const raw = String(req.query.q || '').trim();
    if (!raw || raw.length > 100) {
      return res.status(400).json({ error: 'Query non valida' });
    }
    const limit = parseInt(req.query.limit) || 20;
    const safe = escapeStringRegexp(raw);
    const regex = new RegExp('^' + safe, 'i');

    // Query: title OR content matches regex
    const query = {
      $or: [{ title: { $regex: regex } }, { content: { $regex: regex } }],
    };

    const threads = await Post.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('author', 'username profileImage')
      .select('title content author createdAt')
      .lean();

    const total = await Post.countDocuments(query);

    const processedThreads = await Promise.all(
      threads.map(async (thread) => {
        // Extract hashtags from content (simple regex)
        const hashtags = thread.content.match(/#[a-z0-9_]+/gi) || [];

        const likesCount = await Like.countDocuments({ post: thread._id });
        return {
          _id: thread._id,
          title: thread.title,
          content: thread.content,
          author: thread.author,
          hashtags: hashtags,
          likesCount,
          createdAt: thread.createdAt,
        };
      }),
    );

    res.status(200).json({
      threads: processedThreads,
      total,
    });
  } catch (error) {
    next(error);
  }
};
