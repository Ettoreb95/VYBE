import Post from '../../models/post.model.js';
import User from '../../models/user.model.js';
import UserThreadStatus from '../../models/userThreadStatus.model.js';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import logger from '../../utils/logger.js';
import { isValidContrib } from '../../utils/moderation.js';
import { fetchUrlMetadata } from '../../utils/urlMetadata.js';
import { invalidatePattern as invalidateCachePattern } from '../../utils/cache.js';
import { moderateContent, getContextFromPost } from '../../services/contentModerator.js';
import { detectAIContent } from '../../services/aiDetector.js';
import { detectLanguage } from '../../services/translator.js';
import { track } from '../../utils/analytics.js';
import { buildAntiCartelFeed } from '../../services/engagementScore.js';
import sharp from 'sharp';
import { uploadToCloudinary } from '../../services/media.service.js';
import { syncPostCreateOrUpdate } from '../../utils/searchSync.js';
/**
 * Crea un nuovo post con contenuti e media.
 */
export const createPost = async (req, res, next) => {
  try {
    const {
      content,
      topic,
      targetThreads,
      title,
      poll,
      mediaUrl: bodyMediaUrl,
      mediaType: bodyMediaType,
    } = req.body;
    const userId = req.userId;

    if (!content && !req.file && !bodyMediaUrl && !poll) {
      return next(
        new AppError('Content, media, or poll is required', 400, ErrorCodes.VALIDATION_ERROR),
      );
    }

    const validation = isValidContrib(content || '');
    if (!validation.valid) {
      return next(new AppError(validation.reason, 400, ErrorCodes.VALIDATION_ERROR));
    }

    let mediaUrl = null;
    let mediaType = null;
    let linkData = null;
    let parsedTargetThreads = [];
    let parsedPoll = null;

    if (targetThreads) {
      try {
        parsedTargetThreads =
          typeof targetThreads === 'string' ? JSON.parse(targetThreads) : targetThreads;
        if (!Array.isArray(parsedTargetThreads)) {
          parsedTargetThreads = [];
        }
      } catch (_e) {
        logger.warn(`Invalid targetThreads format: ${targetThreads}`);
        parsedTargetThreads = [];
      }
    }

    if (poll) {
      try {
        parsedPoll = typeof poll === 'string' ? JSON.parse(poll) : poll;
      } catch (_e) {
        logger.warn(`Invalid poll format: ${poll}`);
      }
    }

    if (req.file) {
      const detectedMime = req.file.detectedMime || req.file.mimetype;
      const isImage =
        detectedMime === 'image/jpeg' ||
        detectedMime === 'image/png' ||
        detectedMime === 'image/webp';
      const isVideo = detectedMime === 'video/mp4';

      let uploadBuffer = req.file.buffer;
      if (isImage) {
        uploadBuffer = await sharp(req.file.buffer)
          .resize({
            width: 1200,
            height: 1200,
            fit: 'inside',
            withoutEnlargement: true,
          })
          .webp({ quality: 85 })
          .toBuffer();
      }

      const uploadResult = await uploadToCloudinary(uploadBuffer, 'posts');
      if (!uploadResult?.url) {
        return next(
          new AppError('Failed to upload media. Please try again.', 500, ErrorCodes.INTERNAL_ERROR),
        );
      }

      mediaUrl = uploadResult.url;
      if (isImage) mediaType = 'image';
      else if (isVideo) mediaType = 'video';
      else mediaType = 'file';

      if (mediaType === 'video' || String(detectedMime || '').startsWith('audio/')) {
        logger.info(
          `Media uploaded. Ready for transcription service integration for: ${req.file.originalname}`,
        );
      }
    } else if (bodyMediaType === 'link' && bodyMediaUrl) {
      mediaType = 'link';
      let preview = {
        title: 'External Link',
        description: bodyMediaUrl,
        image: null,
        siteName: new URL(bodyMediaUrl).hostname,
      };
      try {
        const metadata = await fetchUrlMetadata(bodyMediaUrl);
        preview = {
          title: metadata.title || preview.title,
          description: metadata.description || preview.description,
          image: metadata.image || null,
          siteName: preview.siteName,
        };
      } catch (err) {
        logger.warn(`Failed to fetch metadata for ${bodyMediaUrl} in createPost: ${err.message}`);
      }
      linkData = { url: bodyMediaUrl, preview };
    }

    const aiResult = await detectAIContent(content || '');
    const context = getContextFromPost({ content: content || '', topic: topic || 'insight' });
    const moderation = await moderateContent(content || '', {
      language: 'auto',
      context,
      authorId: userId,
    });

    const newPost = new Post({
      author: userId,
      content,
      topic: topic || 'insight',
      mediaUrl,
      mediaType,
      link: linkData,
      title,
      poll: parsedPoll,
      targetThreads: parsedTargetThreads,
      aiLabel: aiResult.label,
      aiScore: aiResult.score,
    });

    if (content && content.trim().length > 0) {
      let language = 'none';
      if (process.env.DISABLE_LANGUAGE_DETECTION === 'true') {
        language = 'none';
      } else {
        try {
          const lang = await detectLanguage(content);
          language = lang && lang !== 'unknown' ? lang : 'none';
        } catch {
          language = 'none';
        }
      }
      newPost.language = language;
    }

    if (moderation.action === 'hide') {
      newPost.status = 'hidden_pending_review';
      newPost.moderationFlag = true;
    } else if (moderation.action === 'warn' || moderation.action === 'flag') {
      newPost.moderationFlag = true;
    }

    await newPost.save();
    try {
      await syncPostCreateOrUpdate(newPost);
    } catch {}

    await track('post_created', userId, { topic: topic || 'insight' }, req);

    await UserThreadStatus.create({
      user: userId,
      post: newPost._id,
      isSubscribed: true,
      lastReadAt: new Date(),
    });

    await newPost.populate('author', 'username profileImage');

    invalidateCachePattern('cache:GET:/feed:*').catch(() => {});

    res.status(201).json({
      success: true,
      post: newPost,
      message: 'Post created successfully',
      moderation,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Recupera i post per il feed/home.
 */
export const getPosts = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const { username } = req.query;

    if (!req.userId) {
      return next(new AppError('Authentication required', 401));
    }

    if (username) {
      const user = await User.findOne({ username });
      if (!user) {
        return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
      }
      const posts = await Post.find({ author: user._id, status: 'published' })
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
        isLikedByMe:
          req.userId && post.likes
            ? post.likes.some((id) => id.toString() === req.userId.toString())
            : false,
        recentLikes: post.likes ? post.likes.slice(-3) : [],
        likes: undefined,
      }));

      await track('feed_viewed', req.userId || null, {}, req);

      return res.status(200).json({
        success: true,
        posts: processedPosts,
        nextCursor,
        hasMore,
      });
    }

    const feed = await buildAntiCartelFeed(req.userId, page, limit);
    const hasMore = feed.length === limit;
    const nextCursor = null;

    const processedPosts = feed.map((post) => ({
      ...post,
      likesCount: post.likes ? post.likes.length : 0,
      isLikedByMe:
        req.userId && post.likes
          ? post.likes.some((id) => id.toString() === req.userId.toString())
          : false,
      recentLikes: post.likes ? post.likes.slice(-3) : [],
      likes: undefined,
    }));

    await track('feed_viewed', req.userId || null, {}, req);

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
