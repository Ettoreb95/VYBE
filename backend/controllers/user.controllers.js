import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import { sanitizeUser } from '../utils/sanitizeUser.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import logger from '../utils/logger.js';

import { createNotification } from '../utils/notificationHelper.js';
import { cache } from '../config/redis.js';
import { invalidateProfileCache } from '../utils/cacheHelpers.js';
import sharp from 'sharp';
import { uploadToCloudinary } from '../services/media.service.js';

export const uploadProfileImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return next(new AppError('No file uploaded', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const processed = await sharp(req.file.buffer)
      .resize({ width: 400, height: 400, fit: 'cover' })
      .webp({ quality: 85 })
      .toBuffer();

    const uploadResult = await uploadToCloudinary(processed, 'profiles');
    if (!uploadResult?.url) {
      return next(
        new AppError(
          'Failed to upload profile image. Please try again.',
          500,
          ErrorCodes.INTERNAL_ERROR,
        ),
      );
    }

    const updated = await User.findByIdAndUpdate(
      req.userId,
      { profileImage: uploadResult.url },
      { new: true },
    ).select('username profileImage');
    if (updated?.username) {
      await invalidateProfileCache(updated.username).catch(() => {});
    }

    res.status(200).json({
      success: true,
      message: 'Profile image updated successfully',
      data: { profileImage: uploadResult.url, publicId: uploadResult.publicId || null },
    });
  } catch (error) {
    next(error);
  }
};

export const getSettings = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    const settings = {
      privacySettings: user.privacySettings,
      notificationSettings: user.notificationSettings,
      uiPrefs: user.uiPrefs,
      preferredLanguage: user.preferredLanguage || 'auto',
    };

    res.status(200).json({ success: true, settings });
  } catch (error) {
    next(error);
  }
};

export const updateSettings = async (req, res, next) => {
  try {
    const { privacySettings, notificationSettings, uiPrefs, preferredLanguage } = req.body;
    const user = await User.findById(req.userId);
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    if (privacySettings) user.privacySettings = { ...user.privacySettings, ...privacySettings };
    if (notificationSettings)
      user.notificationSettings = { ...user.notificationSettings, ...notificationSettings };
    if (uiPrefs) user.uiPrefs = { ...user.uiPrefs, ...uiPrefs };
    if (typeof preferredLanguage === 'string') {
      user.preferredLanguage = preferredLanguage.trim();
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Settings updated successfully',
      settings: {
        privacySettings: user.privacySettings,
        notificationSettings: user.notificationSettings,
        uiPrefs: user.uiPrefs,
        preferredLanguage: user.preferredLanguage || 'auto',
      },
    });
  } catch (error) {
    next(error);
  }
};

import { validatePersonalData } from '../utils/validators.js';

export const updateProfile = async (req, res, next) => {
  try {
    const { name, bio, profession, gender, username, surname, age, country, sex } = req.body;
    const user = await User.findById(req.userId);
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    // Validazione Dati Personali
    // Se uno qualsiasi dei nuovi campi è presente, esegui la validazione completa dei dati personali
    if (name || surname || age || country || sex) {
      const dataToValidate = {
        name: name || user.name,
        surname: surname || user.surname,
        age: age || user.age,
        country: country || user.country,
        sex: sex || user.sex,
      };

      // Solo se stiamo provando a salvare/aggiornare questi campi specifici
      // Se l'utente sta aggiornando solo "bio" o "profession", potremmo saltare questa validazione rigida
      // Ma la richiesta implica "Implementare un modulo... che verifichi... campi obbligatori".
      // Assumiamo che se invii dati al profilo, devono essere validi.

      // Tuttavia, per non rompere update parziali legacy (solo bio),
      // controlliamo se stiamo effettivamente toccando i dati personali.
      const isPersonalDataUpdate =
        name !== undefined ||
        surname !== undefined ||
        age !== undefined ||
        country !== undefined ||
        sex !== undefined;

      if (isPersonalDataUpdate) {
        const validation = validatePersonalData(dataToValidate);
        if (!validation.valid) {
          // Restituisce il primo errore trovato mappato al campo corretto
          const firstField = Object.keys(validation.errors)[0];
          return next(
            new AppError(
              validation.errors[firstField],
              400,
              ErrorCodes.VALIDATION_ERROR,
              firstField,
            ),
          );
        }
      }
    }

    if (username && username !== user.username) {
      const existingUser = await User.findOne({ username });
      if (existingUser) {
        return next(new AppError('Username already taken', 400, ErrorCodes.VALIDATION_ERROR));
      }
      user.username = username;
    }

    if (name !== undefined) user.name = name;
    if (surname !== undefined) user.surname = surname;
    if (age !== undefined) user.age = age;
    if (country !== undefined) user.country = country;
    if (sex !== undefined) user.sex = sex;

    if (bio !== undefined) user.bio = bio;
    if (profession !== undefined) user.profession = profession;
    if (gender !== undefined) user.gender = gender; // Legacy support

    if (req.body.profileImage) user.profileImage = req.body.profileImage;

    await user.save();

    const uname = user.username;
    if (uname) {
      invalidateProfileCache(uname).catch(() => {});
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const checkUsername = async (req, res, next) => {
  try {
    const { username } = req.query;
    if (!username) {
      return next(new AppError('Username required', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const user = await User.findOne({ username });
    if (user) {
      return res.status(200).json({ available: false });
    }
    res.status(200).json({ available: true });
  } catch (error) {
    next(error);
  }
};

export const getUserProfile = async (req, res) => {
  try {
    const { username } = req.params;
    const cacheKey = `profile:${username}`;
    try {
      const cached = await cache.get(cacheKey);
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        return res.status(200).json(cached);
      }
    } catch {}
    const user = await User.findOne({ username });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const stats = {
      postsCount: 0, // Will be populated in frontend or via aggregation
      followersCount: user.followers ? user.followers.length : 0,
      followingCount: user.following ? user.following.length : 0,
    };

    let isFollowing = false;
    if (req.userId) {
      const currentUser = await User.findById(req.userId);
      if (currentUser && currentUser.following.includes(user._id)) {
        isFollowing = true;
      }
    }

    const payload = {
      success: true,
      user: sanitizeUser(user),
      stats,
      isFollowing,
    };
    try {
      await cache.set(cacheKey, payload, 60);
    } catch {}
    res.setHeader('X-Cache', 'MISS');
    res.status(200).json(payload);
  } catch (error) {
    logger.error('Get User Profile Error:', error.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const followUser = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.userId;

    if (id === currentUserId) {
      return res.status(400).json({ success: false, message: 'You cannot follow yourself' });
    }

    const userToFollow = await User.findById(id);
    const currentUser = await User.findById(currentUserId);

    if (!userToFollow || !currentUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (currentUser.following.includes(id)) {
      return res
        .status(400)
        .json({ success: false, message: 'You are already following this user' });
    }

    currentUser.following.push(id);
    userToFollow.followers.push(currentUserId);

    await Promise.all([currentUser.save(), userToFollow.save()]);

    createNotification('follow', currentUserId, userToFollow._id, currentUserId, 'User').catch(
      () => {},
    );

    try {
      await cache.del(`profile:${userToFollow.username}`);
      await cache.del(`followers:${userToFollow._id}`);
      await cache.del(`following:${currentUser._id}`);
    } catch {}

    res.status(200).json({ success: true, message: 'User followed successfully' });
  } catch (error) {
    logger.error('Follow User Error:', error.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const unfollowUser = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.userId;

    const userToUnfollow = await User.findById(id);
    const currentUser = await User.findById(currentUserId);

    if (!userToUnfollow || !currentUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (!currentUser.following.includes(id)) {
      return res.status(400).json({ success: false, message: 'You are not following this user' });
    }

    currentUser.following = currentUser.following.filter((userId) => userId.toString() !== id);
    userToUnfollow.followers = userToUnfollow.followers.filter(
      (userId) => userId.toString() !== currentUserId,
    );

    await Promise.all([currentUser.save(), userToUnfollow.save()]);

    try {
      await cache.del(`profile:${userToUnfollow.username}`);
      await cache.del(`followers:${userToUnfollow._id}`);
      await cache.del(`following:${currentUser._id}`);
    } catch {}

    res.status(200).json({ success: true, message: 'User unfollowed successfully' });
  } catch (error) {
    logger.error('Unfollow User Error:', error.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const getFollowers = async (req, res) => {
  try {
    const { id } = req.params;
    try {
      const cached = await cache.get(`followers:${id}`);
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        return res.status(200).json({ success: true, users: cached });
      }
    } catch {}
    const user = await User.findById(id).populate(
      'followers',
      'username name profileImage profession',
    );
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    try {
      await cache.set(`followers:${id}`, user.followers, 120);
    } catch {}
    res.setHeader('X-Cache', 'MISS');
    res.status(200).json({ success: true, users: user.followers });
  } catch (error) {
    logger.error('Get Followers Error:', error.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const getFollowing = async (req, res) => {
  try {
    const { id } = req.params;
    try {
      const cached = await cache.get(`following:${id}`);
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        return res.status(200).json({ success: true, users: cached });
      }
    } catch {}
    const user = await User.findById(id).populate(
      'following',
      'username name profileImage profession',
    );
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    try {
      await cache.set(`following:${id}`, user.following, 120);
    } catch {}
    res.setHeader('X-Cache', 'MISS');
    res.status(200).json({ success: true, users: user.following });
  } catch (error) {
    logger.error('Get Following Error:', error.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const searchUsers = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.status(400).json({ success: false, message: 'Query required' });

    const users = await User.find({
      $or: [{ username: { $regex: q, $options: 'i' } }, { name: { $regex: q, $options: 'i' } }],
    })
      .select('username name profileImage profession')
      .limit(20);

    res.status(200).json({ success: true, users });
  } catch (error) {
    logger.error('Search Users Error:', error.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const getFavorites = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).populate({
      path: 'favorites.post',
      populate: {
        path: 'author',
        select: 'username profileImage',
      },
    });

    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    // Filter out favorites where the post might have been deleted
    const validFavorites = user.favorites.filter((fav) => fav.post !== null);

    res.status(200).json({
      success: true,
      favorites: validFavorites,
    });
  } catch (error) {
    next(error);
  }
};

export const addFavorite = async (req, res, next) => {
  try {
    const { postId } = req.body;

    if (!postId) {
      return next(new AppError('Post ID is required', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const post = await Post.findById(postId);
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    const user = await User.findById(req.userId);
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    // Check if already favorited
    const isFavorited = user.favorites.some((fav) => fav.post && fav.post.toString() === postId);
    if (isFavorited) {
      return res.status(200).json({ success: true, message: 'Post already in favorites' });
    }

    user.favorites.push({ post: postId, savedAt: new Date() });
    await user.save();

    res.status(200).json({ success: true, message: 'Post added to favorites' });
  } catch (error) {
    next(error);
  }
};

export const removeFavorite = async (req, res, next) => {
  try {
    const { postId } = req.params;

    const user = await User.findById(req.userId);
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    user.favorites = user.favorites.filter((fav) => fav.post && fav.post.toString() !== postId);
    await user.save();

    res.status(200).json({ success: true, message: 'Post removed from favorites' });
  } catch (error) {
    next(error);
  }
};

export const discoverUsers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const currentUser = await User.findById(req.userId).select('following');
    if (!currentUser) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    const excludeIds = [currentUser._id, ...currentUser.following];

    // Using aggregate to allow sorting by followers array length
    const users = await User.aggregate([
      { $match: { _id: { $nin: excludeIds } } },
      {
        $addFields: {
          followersCount: { $size: { $ifNull: ['$followers', []] } },
        },
      },
      { $sort: { followersCount: -1 } },
      { $skip: skip },
      { $limit: limit },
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

    const total = await User.countDocuments({ _id: { $nin: excludeIds } });

    res.status(200).json({
      success: true,
      users,
      hasMore: total > skip + users.length,
      total,
    });
  } catch (error) {
    next(error);
  }
};
