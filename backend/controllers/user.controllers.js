import { sanitizeUser } from '../utils/sanitizeUser.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import logger from '../utils/logger.js';
import { clearAuthCookies } from '../utils/cookie.helper.js';
import { revokeToken } from '../services/tokenBlacklist.js';

import { invalidateProfileCache } from '../utils/cacheHelpers.js';
import { deleteFromCloudinary } from '../services/media.service.js';
import UserRepository from '../repositories/user.repository.js';
import userService from '../services/user.service.js';
import { computeShadowScore } from '../services/shadowScore.service.js';
import Ispira from '../models/ispira.model.js';
import Post from '../models/post.model.js';
import Comment from '../models/comment.model.js';

export const uploadProfileImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return next(new AppError('No file uploaded', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const current = await UserRepository.findById(req.userId);
    if (!current) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }
    const oldPublicId = current.profileImagePublicId || null;

    const uploadedUrl = req.file.path || null;
    const uploadedPublicId = req.file.filename || null;
    if (!uploadedUrl) {
      return next(
        new AppError(
          'Failed to upload profile image. Please try again.',
          500,
          ErrorCodes.INTERNAL_ERROR,
        ),
      );
    }

    const result = await userService.updateProfile({
      userId: req.userId,
      profileImage: uploadedUrl,
    });
    const updated = result.user;
    if (updated?.username) {
      await invalidateProfileCache(updated.username).catch(() => {});
    }

    if (uploadedPublicId) {
      await UserRepository.findByIdAndUpdate(req.userId, {
        profileImagePublicId: uploadedPublicId,
      });
    }
    if (oldPublicId && oldPublicId !== uploadedPublicId) {
      await deleteFromCloudinary(oldPublicId).catch(() => {});
    }

    res.status(200).json({
      success: true,
      message: 'Profile image updated successfully',
      data: { profileImage: uploadedUrl, publicId: uploadedPublicId },
    });
  } catch (error) {
    next(error);
  }
};

export const getSettings = async (req, res, next) => {
  try {
    const result = await userService.getSettings({ userId: req.userId });
    res.status(result.statusCode).json({ success: true, settings: result.settings });
  } catch (error) {
    next(error);
  }
};

export const updateSettings = async (req, res, next) => {
  try {
    const { privacySettings, notificationSettings, uiPrefs, preferredLanguage } = req.body;
    const result = await userService.updateSettings({
      userId: req.userId,
      privacySettings,
      notificationSettings,
      uiPrefs,
      preferredLanguage,
    });
    res.status(result.statusCode).json({
      success: true,
      message: result.message,
      settings: result.settings,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, bio, profession, gender, username, surname, age, country, sex } = req.body;
    const result = await userService.updateProfile({
      userId: req.userId,
      name,
      bio,
      profession,
      gender,
      username,
      surname,
      age,
      country,
      sex,
      profileImage: req.body.profileImage,
    });
    try {
      const score = await computeShadowScore(req.userId);
      logger.info('Shadow score ricalcolato', { userId: req.userId, score });
    } catch (e) {
      logger.warn('Shadow score compute failed', {
        userId: req.userId,
        error: e?.message || String(e),
      });
    }
    res.status(result.statusCode).json({
      success: true,
      message: result.message,
      user: sanitizeUser(result.user),
    });
  } catch (error) {
    next(error);
  }
};

export const checkUsername = async (req, res, next) => {
  try {
    const { username } = req.query;
    const result = await userService.checkUsernameAvailability({ username });
    return res.status(result.statusCode).json({ available: result.available });
  } catch (error) {
    next(error);
  }
};

export const getUserProfile = async (req, res) => {
  try {
    const { username } = req.params;
    const result = await userService.getUserProfile({ username, currentUserId: req.userId });
    if (result.cache) res.setHeader('X-Cache', result.cache);
    return res.status(result.statusCode).json(result.payload);
  } catch (error) {
    logger.error('Get User Profile Error:', error.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const followUser = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await userService.followUser({ targetUserId: id, currentUserId: req.userId });
    if (result.payload) return res.status(result.statusCode).json(result.payload);
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    logger.error('Follow User Error:', error.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const unfollowUser = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await userService.unfollowUser({ targetUserId: id, currentUserId: req.userId });
    if (result.payload) return res.status(result.statusCode).json(result.payload);
    return res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    logger.error('Unfollow User Error:', error.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const getFollowers = async (req, res) => {
  try {
    const { id } = req.params;
    const cursor = req.query.cursor || null;
    const limit = parseInt(req.query.limit) || 20;
    const result = await userService.getFollowers({ id, cursor, limit });
    if (result.cache) res.setHeader('X-Cache', result.cache);
    if (result.payload) return res.status(result.statusCode).json(result.payload);
    return res.status(result.statusCode).json({
      success: true,
      users: result.users,
      nextCursor: result.nextCursor || null,
      hasMore: result.hasMore ?? false,
    });
  } catch (error) {
    logger.error('Get Followers Error:', error.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const getFollowing = async (req, res) => {
  try {
    const { id } = req.params;
    const cursor = req.query.cursor || null;
    const limit = parseInt(req.query.limit) || 20;
    const result = await userService.getFollowing({ id, cursor, limit });
    if (result.cache) res.setHeader('X-Cache', result.cache);
    if (result.payload) return res.status(result.statusCode).json(result.payload);
    return res.status(result.statusCode).json({
      success: true,
      users: result.users,
      nextCursor: result.nextCursor || null,
      hasMore: result.hasMore ?? false,
    });
  } catch (error) {
    logger.error('Get Following Error:', error.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const searchUsers = async (req, res) => {
  try {
    const { q } = req.query;
    const result = await userService.searchUsers({ q });
    res.status(result.statusCode).json({ success: true, users: result.users });
  } catch (error) {
    logger.error('Search Users Error:', error.message);
    const statusCode = error?.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      message: statusCode === 500 ? 'Internal Server Error' : error.message,
    });
  }
};

export const getFavorites = async (req, res, next) => {
  try {
    const result = await userService.getFavorites({ userId: req.userId });
    res.status(result.statusCode).json({
      success: true,
      favorites: result.favorites,
    });
  } catch (error) {
    next(error);
  }
};

export const addFavorite = async (req, res, next) => {
  try {
    const { postId } = req.body;
    try {
      const result = await userService.addFavorite({ userId: req.userId, postId });
      return res.status(result.statusCode).json({ success: true, message: result.message });
    } catch (err) {
      return next(err);
    }
  } catch (error) {
    next(error);
  }
};

export const removeFavorite = async (req, res, next) => {
  try {
    const { postId } = req.params;
    const result = await userService.removeFavorite({ userId: req.userId, postId });
    res.status(result.statusCode).json({ success: true, message: result.message });
  } catch (error) {
    next(error);
  }
};

// Recupera i post condivisi (Ispira) da un utente
export const getSharedPosts = async (req, res, next) => {
  try {
    const { username } = req.params;
    const user = await UserRepository.findByUsername(username);
    if (!user) {
      return next(new AppError('Utente non trovato', 404, ErrorCodes.NOT_FOUND));
    }

    const ispiraDocs = await Ispira.find({ user: user._id }).sort({ createdAt: -1 }).lean();

    const postIds = ispiraDocs.map((d) => d.post);
    const posts = await Post.find({ _id: { $in: postIds }, status: 'published' })
      .populate('author', 'username profileImage')
      .sort({ _id: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      posts,
    });
  } catch (error) {
    next(error);
  }
};

export const getCommentedPosts = async (req, res, next) => {
  try {
    const { username } = req.params;
    const user = await UserRepository.findByUsername(username);
    if (!user) {
      return next(new AppError('Utente non trovato', 404, ErrorCodes.NOT_FOUND));
    }

    // Find all comments by this user, get unique post IDs
    const comments = await Comment.find({ author: user._id }).sort({ createdAt: -1 }).lean();

    const postIds = [...new Set(comments.map((c) => c.post))];
    if (postIds.length === 0) {
      return res.status(200).json({ success: true, posts: [] });
    }

    const posts = await Post.find({ _id: { $in: postIds }, status: 'published' })
      .populate('author', 'username profileImage')
      .sort({ _id: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      posts,
    });
  } catch (error) {
    next(error);
  }
};

export const discoverUsers = async (req, res, next) => {
  try {
    const cursor = req.query.cursor || null;
    const limit = parseInt(req.query.limit) || 10;
    const page = req.query.page ? parseInt(req.query.page) : null;
    const result = await userService.discoverUsers({ userId: req.userId, cursor, limit, page });
    res.status(result.statusCode).json({
      success: true,
      users: result.users,
      nextCursor: result.nextCursor || null,
      hasMore: result.hasMore,
      total: result.total,
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    const result = await userService.changePassword({
      userId: req.userId,
      currentPassword,
      newPassword,
    });
    await revokeToken(req.auth?.jti, req.auth?.exp);
    clearAuthCookies(res);
    return res.status(result.statusCode).json({
      success: true,
      message: 'Password updated. Please sign in again.',
    });
  } catch (error) {
    next(error);
  }
};
