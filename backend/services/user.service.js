import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import mongoose from 'mongoose';
import UserRepository from '../repositories/user.repository.js';
import PostRepository from '../repositories/post.repository.js';
import Follow from '../models/follow.model.js';
import { validatePassword, validatePersonalData } from '../utils/validators.js';
import { sanitizeUser } from '../utils/sanitizeUser.js';
import { cache } from '../config/redis.js';
import { invalidateProfileCache } from '../utils/cacheHelpers.js';
import { createNotification } from '../utils/notificationHelper.js';
import { syncUserCreateOrUpdate } from '../utils/searchSync.js';
import bcrypt from 'bcrypt';
import { revokeAllUserTokens } from './auth/session.service.js';

const themeToDarkMode = (theme) => {
  if (typeof theme !== 'string') return null;
  const t = theme.trim().toLowerCase();
  if (t === 'dark') return 'On';
  if (t === 'light') return 'Off';
  if (t === 'system') return 'System';
  return null;
};

const darkModeToTheme = (darkMode) => {
  if (darkMode === 'On') return 'dark';
  if (darkMode === 'Off') return 'light';
  return 'system';
};

const toUiPrefsResponse = (uiPrefs) => {
  const obj = uiPrefs?.toObject ? uiPrefs.toObject() : uiPrefs || {};
  const theme = darkModeToTheme(obj?.darkMode);
  return { ...obj, theme };
};

export class UserService {
  async getSettings({ userId }) {
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    return {
      statusCode: 200,
      settings: {
        privacy: user.privacy,
        privacySettings: user.privacySettings || {},
        notificationSettings: user.notificationSettings,
        uiPrefs: toUiPrefsResponse(user.uiPrefs),
        preferredLanguage: user.preferredLanguage || 'auto',
      },
    };
  }

  async updateSettings({
    userId,
    privacy,
    privacySettings,
    notificationSettings,
    uiPrefs,
    preferredLanguage,
  }) {
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    // Dual-write: accetta sia 'privacy' che 'privacySettings' in input; usa 'privacy' come source of truth
    if (privacy && typeof privacy === 'object') {
      user.privacy = { ...user.privacy, ...privacy };
      // Mantieni compatibilità best-effort
      user.privacySettings = user.privacySettings || {};
      if (privacy.profileVisibility) {
        user.privacySettings.accountVisibility =
          privacy.profileVisibility === 'private'
            ? 'Private'
            : privacy.profileVisibility === 'followers_only'
              ? 'Private' // non esiste mapping esatto; mantieni più restrittivo
              : 'Public';
      }
      if (privacy.allowMessageFrom) {
        user.privacySettings.directMessageVisibility =
          privacy.allowMessageFrom === 'nobody'
            ? 'Nobody'
            : privacy.allowMessageFrom === 'following'
              ? 'Followers'
              : 'Everyone';
      }
    }
    if (privacySettings && typeof privacySettings === 'object') {
      user.privacySettings = { ...user.privacySettings, ...privacySettings };
      // Aggiorna anche 'privacy' se campi mappabili sono presenti
      const mapped = {};
      if (privacySettings.accountVisibility) {
        mapped.profileVisibility =
          privacySettings.accountVisibility === 'Private'
            ? 'private'
            : privacySettings.accountVisibility === 'Followers'
              ? 'followers_only'
              : 'public';
      }
      if (privacySettings.directMessageVisibility) {
        mapped.allowMessageFrom =
          privacySettings.directMessageVisibility === 'Nobody'
            ? 'nobody'
            : privacySettings.directMessageVisibility === 'Followers'
              ? 'following'
              : 'everyone';
      }
      user.privacy = { ...user.privacy, ...mapped };
    }
    if (notificationSettings)
      user.notificationSettings = { ...user.notificationSettings, ...notificationSettings };
    if (uiPrefs && typeof uiPrefs === 'object') {
      const nextUiPrefs = { ...(user.uiPrefs?.toObject ? user.uiPrefs.toObject() : user.uiPrefs) };
      Object.assign(nextUiPrefs, uiPrefs);
      const mappedDarkMode = themeToDarkMode(uiPrefs?.theme);
      if (mappedDarkMode) nextUiPrefs.darkMode = mappedDarkMode;
      user.uiPrefs = nextUiPrefs;
    }
    if (typeof preferredLanguage === 'string') user.preferredLanguage = preferredLanguage.trim();
    await UserRepository.save(user);
    try {
      await syncUserCreateOrUpdate(user);
    } catch {}
    return {
      statusCode: 200,
      settings: {
        privacy: user.privacy,
        privacySettings: user.privacySettings || {},
        notificationSettings: user.notificationSettings,
        uiPrefs: toUiPrefsResponse(user.uiPrefs),
        preferredLanguage: user.preferredLanguage || 'auto',
      },
      message: 'Settings updated successfully',
    };
  }

  async updateProfile({
    userId,
    name,
    bio,
    profession,
    gender,
    username,
    surname,
    age,
    country,
    sex,
    profileImage,
  }) {
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);

    const isPersonalDataUpdate = [name, surname, age, country, sex].some((v) => v !== undefined);
    if (isPersonalDataUpdate) {
      const dataToValidate = {
        name: name ?? user.name,
        surname: surname ?? user.surname,
        age: age ?? user.age,
        country: country ?? user.country,
        sex: sex ?? user.sex,
      };
      const validation = validatePersonalData(dataToValidate);
      if (!validation.valid) {
        const firstField = Object.keys(validation.errors)[0];
        throw new AppError(
          validation.errors[firstField],
          400,
          ErrorCodes.VALIDATION_ERROR,
          firstField,
        );
      }
    }

    if (username && username !== user.username) {
      // UserRepository.findByUsername invece di import diretto del model
      const existing = await UserRepository.findByUsername(username);
      if (existing) throw new AppError('Username already taken', 400, ErrorCodes.VALIDATION_ERROR);
      user.username = username;
    }

    if (name !== undefined) user.name = name;
    if (surname !== undefined) user.surname = surname;
    if (age !== undefined) user.age = age;
    if (country !== undefined) user.country = country;
    if (sex !== undefined) user.sex = sex;
    if (bio !== undefined) user.bio = bio;
    if (profession !== undefined) user.profession = profession;
    if (gender !== undefined) user.gender = gender;
    if (profileImage) user.profileImage = profileImage;

    await UserRepository.save(user);
    if (user.username) invalidateProfileCache(user.username).catch(() => {});
    try {
      await syncUserCreateOrUpdate(user);
    } catch {}
    return { statusCode: 200, message: 'Profile updated successfully', user };
  }

  async changePassword({ userId, currentPassword, newPassword }) {
    if (!currentPassword || !newPassword) {
      throw new AppError('All fields are required', 400, ErrorCodes.VALIDATION_ERROR);
    }

    const passV = validatePassword(newPassword);
    if (!passV.valid) {
      throw new AppError(passV.error, 400, ErrorCodes.VALIDATION_ERROR, 'newPassword');
    }

    const user = await UserRepository.findByIdWithSelect(userId, '+password');
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);

    const isMatch = await bcrypt.compare(String(currentPassword), String(user.password || ''));
    if (!isMatch) {
      throw new AppError('Invalid current password', 400, ErrorCodes.INVALID_CREDENTIALS);
    }

    user.password = await bcrypt.hash(String(newPassword), 12);
    await UserRepository.save(user, { validateBeforeSave: false });
    try {
      await revokeAllUserTokens(String(user._id));
    } catch {}

    return { statusCode: 200, message: 'Password updated' };
  }

  async getUserProfile({ username, currentUserId }) {
    const cacheKey = `profile:${username}`;
    try {
      const cached = await cache.get(cacheKey);
      if (cached) return { statusCode: 200, cache: 'HIT', payload: cached };
    } catch {}
    const user = await UserRepository.findByUsername(username);
    if (!user) return { statusCode: 404, payload: { success: false, message: 'User not found' } };
    const stats = {
      postsCount: 0,
      followersCount: await Follow.countDocuments({ following: user._id }),
      followingCount: await Follow.countDocuments({ follower: user._id }),
    };
    let isFollowing = false;
    if (currentUserId) {
      const exists = await Follow.exists({ follower: currentUserId, following: user._id });
      if (exists) isFollowing = true;
    }
    const payload = { success: true, user: sanitizeUser(user), stats, isFollowing };
    try {
      await cache.set(cacheKey, payload, 60);
    } catch {}
    return { statusCode: 200, cache: 'MISS', payload };
  }

  async getFollowers({ id, cursor = null, limit = 20 } = {}) {
    try {
      if (!cursor) {
        const cached = await cache.get(`followers:${id}`);
        if (cached) return { statusCode: 200, cache: 'HIT', users: cached, hasMore: false };
      }
    } catch {}

    const safeLimit = Math.min(Number(limit) || 20, 100);
    const filter = { following: id };
    if (cursor && mongoose.Types.ObjectId.isValid(cursor)) {
      filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
    }
    const follows = await Follow.find(filter)
      .sort({ _id: -1 })
      .limit(safeLimit + 1)
      .populate('follower', 'username name profileImage profession')
      .lean();
    const hasMore = follows.length > safeLimit;
    const page = hasMore ? follows.slice(0, safeLimit) : follows;
    const data = page.map((f) => f.follower).filter(Boolean);
    const nextCursor = hasMore ? String(page[page.length - 1]._id) : null;

    try {
      if (!cursor) await cache.set(`followers:${id}`, data, 60);
    } catch {}

    return { statusCode: 200, users: data, hasMore, nextCursor };
  }

  async getFollowing({ id, cursor = null, limit = 20 } = {}) {
    try {
      if (!cursor) {
        const cached = await cache.get(`following:${id}`);
        if (cached) return { statusCode: 200, cache: 'HIT', users: cached, hasMore: false };
      }
    } catch {}

    const safeLimit = Math.min(Number(limit) || 20, 100);
    const filter = { follower: id };
    if (cursor && mongoose.Types.ObjectId.isValid(cursor)) {
      filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
    }
    const follows = await Follow.find(filter)
      .sort({ _id: -1 })
      .limit(safeLimit + 1)
      .populate('following', 'username name profileImage profession')
      .lean();
    const hasMore = follows.length > safeLimit;
    const page = hasMore ? follows.slice(0, safeLimit) : follows;
    const data = page.map((f) => f.following).filter(Boolean);
    const nextCursor = hasMore ? String(page[page.length - 1]._id) : null;

    try {
      if (!cursor) await cache.set(`following:${id}`, data, 60);
    } catch {}

    return { statusCode: 200, users: data, hasMore, nextCursor };
  }

  async followUser({ targetUserId, currentUserId }) {
    if (String(targetUserId) === String(currentUserId))
      return {
        statusCode: 400,
        payload: { success: false, message: 'You cannot follow yourself' },
      };
    const userToFollow = await UserRepository.findById(targetUserId);
    const currentUser = await UserRepository.findById(currentUserId);
    if (!userToFollow || !currentUser)
      return { statusCode: 404, payload: { success: false, message: 'User not found' } };
    if (await Follow.exists({ follower: currentUserId, following: targetUserId }))
      return {
        statusCode: 400,
        payload: { success: false, message: 'You are already following this user' },
      };
    // relazione gestita esclusivamente tramite Follow collection
    createNotification('follow', currentUserId, userToFollow._id, currentUserId, 'User').catch(
      () => {},
    );
    try {
      if (userToFollow.username) await cache.del(`profile:${userToFollow.username}`);
      await cache.del(`followers:${userToFollow._id}`);
      await cache.del(`following:${currentUser._id}`);
    } catch {}
    await Follow.create({ follower: currentUserId, following: targetUserId }).catch((err) => {
      if (err?.code !== 11000) throw err;
    });
    return { statusCode: 200, message: 'User followed successfully' };
  }

  async unfollowUser({ targetUserId, currentUserId }) {
    const userToUnfollow = await UserRepository.findById(targetUserId);
    const currentUser = await UserRepository.findById(currentUserId);
    if (!userToUnfollow || !currentUser)
      return { statusCode: 404, payload: { success: false, message: 'User not found' } };
    if (!(await Follow.exists({ follower: currentUserId, following: targetUserId })))
      return {
        statusCode: 400,
        payload: { success: false, message: 'You are not following this user' },
      };
    // rimuovi relazione esclusivamente tramite Follow collection
    try {
      if (userToUnfollow.username) await cache.del(`profile:${userToUnfollow.username}`);
      await cache.del(`followers:${userToUnfollow._id}`);
      await cache.del(`following:${currentUser._id}`);
    } catch {}
    await Follow.deleteOne({ follower: currentUserId, following: targetUserId });
    return { statusCode: 200, message: 'User unfollowed successfully' };
  }

  async addFavorite({ userId, postId }) {
    if (!postId) throw new AppError('Post ID is required', 400, ErrorCodes.VALIDATION_ERROR);
    const post = await PostRepository.findById(postId);
    if (!post) throw new AppError('Post not found', 404, ErrorCodes.NOT_FOUND);
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    const isFavorited = user.favorites.some((fav) => fav.post && fav.post.toString() === postId);
    if (isFavorited) return { statusCode: 200, message: 'Post already in favorites' };
    user.favorites.push({ post: postId, savedAt: new Date() });
    await UserRepository.save(user);
    return { statusCode: 200, message: 'Post added to favorites' };
  }

  async removeFavorite({ userId, postId }) {
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    user.favorites = user.favorites.filter((fav) => fav.post && fav.post.toString() !== postId);
    await UserRepository.save(user);
    return { statusCode: 200, message: 'Post removed from favorites' };
  }

  async getFavorites({ userId }) {
    const user = await UserRepository.findWithPopulate(userId, {
      path: 'favorites.post',
      populate: { path: 'author', select: 'username profileImage' },
    });
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    const validFavorites = user.favorites.filter((fav) => fav.post !== null);
    return { statusCode: 200, favorites: validFavorites };
  }

  async blockUser({ userId, targetUserId }) {
    const user = await UserRepository.findById(userId);
    const target = await UserRepository.findById(targetUserId);
    if (!user || !target) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    user.blockedUsers = Array.isArray(user.blockedUsers) ? user.blockedUsers : [];
    const already = user.blockedUsers.some((id) => String(id) === String(targetUserId));
    if (already) return { statusCode: 200, message: 'Already blocked' };
    user.blockedUsers.push(targetUserId);
    await Promise.all([
      UserRepository.save(user),
      Follow.deleteOne({ follower: userId, following: targetUserId }),
      Follow.deleteOne({ follower: targetUserId, following: userId }),
    ]);
    return { statusCode: 200, message: 'User blocked successfully' };
  }

  async muteUser({ userId, targetUserId }) {
    const user = await UserRepository.findById(userId);
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
    user.mutedUsers = Array.isArray(user.mutedUsers) ? user.mutedUsers : [];
    const already = user.mutedUsers.some((id) => String(id) === String(targetUserId));
    if (already) return { statusCode: 200, message: 'Already muted' };
    user.mutedUsers.push(targetUserId);
    await UserRepository.save(user);
    return { statusCode: 200, message: 'User muted successfully' };
  }

  async checkUsernameAvailability({ username }) {
    if (!username) throw new AppError('Username required', 400, ErrorCodes.VALIDATION_ERROR);
    const user = await UserRepository.findByUsername(username);
    return { statusCode: 200, available: !user };
  }

  async searchUsers({ q }) {
    if (!q) throw new AppError('Query required', 400, ErrorCodes.VALIDATION_ERROR);
    // Nota: questo metodo è fallback — la ricerca primaria passa da Meilisearch in search.controller
    const users = await UserRepository.aggregate([
      {
        $match: {
          $or: [{ username: { $regex: q, $options: 'i' } }, { name: { $regex: q, $options: 'i' } }],
          isBanned: { $ne: true },
        },
      },
      { $project: { username: 1, name: 1, profileImage: 1, profession: 1 } },
      { $limit: 20 },
    ]);
    return { statusCode: 200, users };
  }

  async discoverUsers({ userId, cursor = null, limit = 10, page = null } = {}) {
    const { withSpan } = await import('../monitoring/tracing-config.js');
    return withSpan(
      'RecommendationsService.discoverUsers',
      async (span) => {
        span.setAttribute('vybe.component', 'service');
        if (userId) span.setAttribute('user.id', String(userId));
        const currentUser = await UserRepository.findById(userId);
        if (!currentUser) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
        const followDocs = await Follow.find({ follower: currentUser._id })
          .select('following')
          .lean();
        const followingIds = followDocs.map((f) => f.following);
        const excludeIds = [currentUser._id, ...followingIds];
        const safeLimit = Math.min(Number(limit) || 10, 50);
        span.setAttribute('paging.limit', safeLimit);
        if (page) span.setAttribute('paging.page', Number(page));
        if (cursor) span.setAttribute('paging.cursor.present', true);

        const baseMatch = { _id: { $nin: excludeIds }, isBanned: { $ne: true } };
        const pipeline = [
          { $match: baseMatch },
          {
            $lookup: {
              from: 'follows',
              localField: '_id',
              foreignField: 'following',
              as: 'follows',
            },
          },
          { $addFields: { followersCount: { $size: '$follows' } } },
          { $sort: { followersCount: -1, _id: -1 } },
        ];

        if (page && Number(page) >= 1) {
          const skip = (Number(page) - 1) * safeLimit;
          const total = await UserRepository.countDocuments(baseMatch);
          const users = await UserRepository.aggregate([
            ...pipeline,
            { $skip: skip },
            { $limit: safeLimit },
            {
              $project: {
                _id: 1,
                username: 1,
                name: 1,
                profileImage: 1,
                bio: 1,
                profession: 1,
                followersCount: 1,
              },
            },
          ]);
          const hasMore = skip + users.length < total;
          return { statusCode: 200, users, hasMore, nextCursor: null, total };
        }

        let followersCountCursor = null;
        let idCursor = null;
        if (cursor && typeof cursor === 'string') {
          const parts = cursor.split('|');
          if (parts.length >= 2) {
            const fc = Number(parts[0]);
            followersCountCursor = Number.isFinite(fc) ? fc : null;
            const idStr = parts[1];
            if (mongoose.Types.ObjectId.isValid(idStr)) {
              idCursor = new mongoose.Types.ObjectId(idStr);
            }
          }
        }

        if (followersCountCursor !== null && idCursor) {
          pipeline.push({
            $match: {
              $or: [
                { followersCount: { $lt: followersCountCursor } },
                { $and: [{ followersCount: followersCountCursor }, { _id: { $lt: idCursor } }] },
              ],
            },
          });
        }

        const docs = await UserRepository.aggregate([
          ...pipeline,
          { $limit: safeLimit + 1 },
          {
            $project: {
              _id: 1,
              username: 1,
              name: 1,
              profileImage: 1,
              bio: 1,
              profession: 1,
              followersCount: 1,
            },
          },
        ]);

        const hasMore = docs.length > safeLimit;
        const users = hasMore ? docs.slice(0, safeLimit) : docs;
        const nextCursor = hasMore
          ? `${users[users.length - 1].followersCount}|${users[users.length - 1]._id}`
          : null;
        const total = await UserRepository.countDocuments(baseMatch);

        return { statusCode: 200, users, hasMore, nextCursor, total };
      },
      { 'db.collection': 'users' },
    );
  }
}

const userService = new UserService();

export const updateSettingsService = (args) => userService.updateSettings(args);
export const updateProfileService = (args) => userService.updateProfile(args);
export const getUserProfileService = (args) => userService.getUserProfile(args);
export const getFollowersService = (args) => userService.getFollowers(args);
export const getFollowingService = (args) => userService.getFollowing(args);
export const followUserService = (args) => userService.followUser(args);
export const unfollowUserService = (args) => userService.unfollowUser(args);
export const addFavoriteService = (args) => userService.addFavorite(args);
export const removeFavoriteService = (args) => userService.removeFavorite(args);
export const getFavoritesService = (args) => userService.getFavorites(args);
export const blockUserService = (args) => userService.blockUser(args);
export const muteUserService = (args) => userService.muteUser(args);
export const checkUsernameAvailabilityService = (args) =>
  userService.checkUsernameAvailability(args);
export const searchUsersService = (args) => userService.searchUsers(args);
export const discoverUsersService = (args) => userService.discoverUsers(args);

export default userService;
