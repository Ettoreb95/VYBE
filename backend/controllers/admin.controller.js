import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import Comment from '../models/comment.model.js';
import Report from '../models/report.model.js';
import UserThreadStatus from '../models/userThreadStatus.model.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import { syncPostDelete } from '../utils/searchSync.js';
import logger from '../utils/logger.js';
import { invalidateUserFeed } from '../services/feedCache.service.js';
import { revokeAllUserTokens } from '../services/auth/session.service.js';

export const getDashboardStats = async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      newUsersToday,
      newUsersThisWeek,
      postsToday,
      pendingReportsCount,
      recentPostAuthors,
      recentCommentAuthors,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ createdAt: { $gte: startOfToday } }),
      User.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
      Post.countDocuments({ createdAt: { $gte: startOfToday } }),
      Report.countDocuments({ status: 'pending' }),
      Post.distinct('author', { createdAt: { $gte: since24h } }),
      Comment.distinct('author', { createdAt: { $gte: since24h } }),
    ]);

    const activeSet = new Set([
      ...recentPostAuthors.map((id) => id.toString()),
      ...recentCommentAuthors.map((id) => id.toString()),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Dashboard stats retrieved',
      data: {
        totalUsers,
        newUsersToday,
        newUsersThisWeek,
        postsToday,
        pendingReports: pendingReportsCount,
        activeUsers24h: activeSet.size,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getUsers = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = 20;
    const skip = (page - 1) * limit;

    const { banned, verified, search } = req.query;
    const filter = {};

    if (typeof banned !== 'undefined') {
      filter.isBanned = banned === 'true';
    }
    if (typeof verified !== 'undefined') {
      filter.isVerified = verified === 'true';
    }
    if (search && search.trim().length > 0) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ username: regex }, { email: regex }, { name: regex }, { surname: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select('username email name surname profileImage role isVerified isBanned createdAt'),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Users retrieved',
      data: {
        users,
        page,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const banUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};

    const user = await User.findById(id);
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }
    if (user.role === 'admin') {
      return next(new AppError('Cannot ban an administrator', 403, ErrorCodes.FORBIDDEN));
    }

    user.isBanned = true;
    user.bannedReason = reason || 'Violazione delle norme della community';
    user.bannedAt = new Date();
    await user.save();
    await revokeAllUserTokens(String(user._id));

    return res.status(200).json({
      success: true,
      message: 'User banned',
      data: {
        id: user._id,
        isBanned: user.isBanned,
        bannedReason: user.bannedReason,
        bannedAt: user.bannedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const unbanUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    user.isBanned = false;
    user.bannedReason = null;
    user.bannedAt = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'User unbanned',
      data: { id: user._id, isBanned: user.isBanned },
    });
  } catch (error) {
    next(error);
  }
};

export const getPendingReports = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = 50;
    const skip = (page - 1) * limit;
    const [reports, total] = await Promise.all([
      Report.find({ status: 'pending' }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Report.countDocuments({ status: 'pending' }),
    ]);

    const postIds = [];
    const commentIds = [];
    const userIds = [];
    for (const r of reports) {
      if (r.targetType === 'post') postIds.push(r.targetId);
      if (r.targetType === 'comment') commentIds.push(r.targetId);
      if (r.targetType === 'user') userIds.push(r.targetId);
    }

    const [posts, comments, users] = await Promise.all([
      postIds.length
        ? Post.find({ _id: { $in: postIds } })
            .populate('author', 'username profileImage')
            .lean()
        : [],
      commentIds.length
        ? Comment.find({ _id: { $in: commentIds } })
            .populate('author', 'username profileImage')
            .lean()
        : [],
      userIds.length
        ? User.find({ _id: { $in: userIds } })
            .select('username name profileImage isBanned')
            .lean()
        : [],
    ]);
    const postMap = new Map(posts.map((p) => [p._id.toString(), p]));
    const commentMap = new Map(comments.map((c) => [c._id.toString(), c]));
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    const enriched = reports.map((r) => {
      let target = null;
      if (r.targetType === 'post') target = postMap.get(r.targetId.toString()) || null;
      if (r.targetType === 'comment') target = commentMap.get(r.targetId.toString()) || null;
      if (r.targetType === 'user') target = userMap.get(r.targetId.toString()) || null;
      return { ...r, target };
    });

    return res.status(200).json({
      success: true,
      message: 'Pending reports retrieved',
      data: { reports: enriched, page, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

export const resolveReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action } = req.body || {};

    if (!['dismiss', 'warn', 'remove'].includes(action)) {
      return next(new AppError('Invalid action', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const report = await Report.findById(id);
    if (!report) {
      return next(new AppError('Report not found', 404, ErrorCodes.NOT_FOUND));
    }

    if (action === 'dismiss') {
      report.status = 'dismissed';
      await report.save();
      return res.status(200).json({ success: true, message: 'Report dismissed' });
    }

    if (action === 'warn') {
      report.status = 'reviewed';
      await report.save();
      return res.status(200).json({ success: true, message: 'User warned' });
    }

    // remove
    if (report.targetType === 'post') {
      const postId = report.targetId.toString();
      await Comment.deleteMany({ post: postId });
      await User.updateMany({}, { $pull: { favorites: { post: postId }, bookmarks: postId } });
      await UserThreadStatus.deleteMany({ post: postId });
      await Post.findByIdAndDelete(postId);
      try {
        await syncPostDelete(postId.toString());
      } catch (e) {
        logger.error(e);
      }
    } else if (report.targetType === 'comment') {
      const comment = await Comment.findById(report.targetId);
      if (comment) {
        await Comment.findByIdAndDelete(comment._id);
        await Post.findByIdAndUpdate(comment.post, { $pull: { comments: comment._id } });
      }
    } else if (report.targetType === 'user') {
      await User.findByIdAndUpdate(report.targetId, {
        isBanned: true,
        bannedReason: 'Rimosso a seguito di segnalazione',
        bannedAt: new Date(),
      });
    }

    report.status = 'actioned';
    await report.save();
    return res.status(200).json({ success: true, message: 'Report resolved' });
  } catch (error) {
    next(error);
  }
};

export const deletePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    const post = await Post.findById(id);
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    await Comment.deleteMany({ post: id });
    await User.updateMany({}, { $pull: { favorites: { post: id }, bookmarks: id } });
    await UserThreadStatus.deleteMany({ post: id });
    await Post.findByIdAndDelete(id);
    await Report.updateMany({ targetType: 'post', targetId: id }, { $set: { status: 'actioned' } });
    try {
      await syncPostDelete(id);
    } catch {}
    try {
      await invalidateUserFeed(req.userId);
    } catch {}

    return res.status(200).json({ success: true, message: 'Post deleted by admin' });
  } catch (error) {
    next(error);
  }
};

export const deleteComment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const comment = await Comment.findById(id);
    if (!comment) {
      return next(new AppError('Comment not found', 404, ErrorCodes.NOT_FOUND));
    }

    await Comment.findByIdAndDelete(id);
    await Post.findByIdAndUpdate(comment.post, { $pull: { comments: id } });
    await Report.updateMany(
      { targetType: 'comment', targetId: id },
      { $set: { status: 'actioned' } },
    );

    return res.status(200).json({ success: true, message: 'Comment deleted by admin' });
  } catch (error) {
    next(error);
  }
};
