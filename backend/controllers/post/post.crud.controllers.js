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
import { detectAIContent, heuristicAIScore } from '../../services/aiDetector.js';
import { detectLanguage } from '../../services/translator.js';
import { track } from '../../utils/analytics.js';
import { buildAntiCartelFeedCursor } from '../../services/engagementScore.js';
import { syncPostCreateOrUpdate } from '../../utils/searchSync.js';
import { getCachedFeed, setCachedFeed, invalidateFeed } from '../../services/feedCache.service.js';
import { invalidateUserFeed } from '../../services/feedCache.service.js';
import { mediaUploadQueue } from '../../queues/mediaUploadQueue.js';
import { enqueueAiModeration } from '../../queues/pythonQueue.js';
import Follow from '../../models/follow.model.js';
import Like from '../../models/like.model.js';
import Comment from '../../models/comment.model.js';
import { uploadToCloudinary } from '../../services/media.service.js';
import { updateShadowScore } from '../../services/shadowScore.service.js';
import { normalizeVisibility, buildVisibilityFilter } from '../../utils/visibility.js';

// Orizzonti temporali ammessi per i post di tipo "visione".
const VISION_HORIZONS = ['6m', '1y', '3y', '5y+'];

/**
 * Crea un nuovo post con contenuti e media.
 */
export const createPost = async (req, res, next) => {
  try {
    const {
      content,
      topic,
      postType,
      targetThreads,
      title,
      poll,
      integrationSourcePost,
      visionHorizon,
      mediaUrl: bodyMediaUrl,
      mediaType: bodyMediaType,
      visibility: rawVisibility,
    } = req.body;
    const userId = req.userId;
    const visibility = normalizeVisibility(rawVisibility);

    const filesA = Array.isArray(req.files?.files) ? req.files.files : [];
    const filesB = Array.isArray(req.files?.file) ? req.files.file : [];
    const singleFile = req.file ? [req.file] : [];
    const allFiles = [...singleFile, ...filesA, ...filesB];
    const mediaGallery = [];

    if (!content && allFiles.length === 0 && !bodyMediaUrl && !poll) {
      return next(
        new AppError('Content, media, or poll is required', 400, ErrorCodes.VALIDATION_ERROR),
      );
    }

    const validation = isValidContrib(content || '');
    if (!validation.valid) {
      return next(new AppError(validation.reason, 400, ErrorCodes.VALIDATION_ERROR));
    }

    let mediaUrl = null;
    let mediaPublicId = null;
    let mediaType = null;
    let linkData = null;
    let parsedTargetThreads = [];
    let parsedPoll = null;
    let parsedAiDeclaration = null;
    let integrationSourceDoc = null;
    const normalizedPostType = postType || topic || 'insight';
    const normalizedVisionHorizon = VISION_HORIZONS.includes(visionHorizon) ? visionHorizon : null;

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

    if (normalizedPostType === 'integrazione' && !integrationSourcePost) {
      return next(
        new AppError(
          'Seleziona un tuo post da integrare prima di pubblicare.',
          400,
          ErrorCodes.VALIDATION_ERROR,
        ),
      );
    }

    if (normalizedPostType === 'integrazione' && integrationSourcePost) {
      integrationSourceDoc = await Post.findOne({
        _id: integrationSourcePost,
        author: userId,
        status: 'published',
      }).select('_id author');

      if (!integrationSourceDoc) {
        return next(
          new AppError(
            'Il post selezionato per l’integrazione non esiste o non ti appartiene.',
            400,
            ErrorCodes.VALIDATION_ERROR,
          ),
        );
      }
    }

    if (normalizedPostType === 'fonte' && !bodyMediaUrl) {
      return next(
        new AppError(
          'Inserisci l’URL della fonte prima di pubblicare.',
          400,
          ErrorCodes.VALIDATION_ERROR,
        ),
      );
    }

    if (req.body?.aiDeclaration) {
      try {
        const raw =
          typeof req.body.aiDeclaration === 'string'
            ? JSON.parse(req.body.aiDeclaration)
            : req.body.aiDeclaration;
        const usageAllowed = ['supporto_editoriale', 'correzione_formale', 'chiarezza_marginale'];
        const hasAiContent = Boolean(raw?.hasAiContent);
        const aiPercentage = Number(raw?.aiPercentage ?? 0);
        const aiUsageType = raw?.aiUsageType ?? null;
        if (Number.isNaN(aiPercentage) || aiPercentage < 0) {
          return next(
            new AppError('Invalid aiDeclaration.aiPercentage', 400, ErrorCodes.VALIDATION_ERROR),
          );
        } else if (aiPercentage > 5) {
          return res
            .status(400)
            .json({ code: 'AI_LIMIT_EXCEEDED', message: 'AI content percentage exceeds 5%' });
        }
        if (aiUsageType !== null && !usageAllowed.includes(aiUsageType)) {
          return next(
            new AppError('Invalid aiDeclaration.aiUsageType', 400, ErrorCodes.VALIDATION_ERROR),
          );
        }
        parsedAiDeclaration = {
          hasAiContent,
          aiPercentage,
          aiUsageType,
          declaredAt: hasAiContent ? new Date() : null,
        };
      } catch (_e) {
        return next(
          new AppError('Invalid aiDeclaration payload', 400, ErrorCodes.VALIDATION_ERROR),
        );
      }
    }

    if (
      String(process.env.ASYNC_UPLOAD).toLowerCase() === 'true' &&
      allFiles.length > 0 &&
      !String(allFiles[0]?.path || '').startsWith('http')
    ) {
      const fs = await import('fs/promises');
      const first = allFiles[0];
      const mimeType = first?.mimetype || 'application/octet-stream';
      let fileBuffer = null;
      try {
        const buffer = await fs.readFile(first.path);
        fileBuffer = buffer.toString('base64');
      } finally {
        await fs.unlink(first.path).catch(() => {});
      }

      if (!fileBuffer) {
        return next(
          new AppError('Failed to read media. Please try again.', 500, ErrorCodes.INTERNAL_ERROR),
        );
      }

      const newPost = await Post.create({
        author: userId,
        content,
        topic: normalizedPostType,
        title: title || undefined,
        poll: poll || undefined,
        integrationSourcePost: integrationSourceDoc?._id || null,
        visionHorizon: normalizedVisionHorizon,
        mediaUrl: null,
        mediaType: null,
        link: null,
        aiDeclaration: parsedAiDeclaration || undefined,
        visibility,
      });

      const job = await mediaUploadQueue.add(
        'uploadPostMedia',
        {
          postId: String(newPost._id),
          fileBuffer,
          mimeType,
        },
        {
          jobId: String(newPost._id),
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
        },
      );

      return res.status(202).json({
        success: true,
        status: 'processing',
        jobId: job?.id,
        postId: newPost._id,
      });
    }

    if (allFiles.length > 0) {
      for (const f of allFiles) {
        const detectedMime = f.mimetype;
        const isImage =
          detectedMime === 'image/jpeg' ||
          detectedMime === 'image/png' ||
          detectedMime === 'image/webp';
        const isVideo =
          detectedMime === 'video/mp4' ||
          detectedMime === 'video/quicktime' ||
          detectedMime === 'video/webm';
        let url = f?.path || null;
        let publicId = f?.filename || null;
        if (!url) {
          return next(new AppError('Failed to upload media. Please try again.', 500));
        }
        if (!String(url).startsWith('http')) {
          const fs = await import('fs/promises');
          let buffer = null;
          try {
            buffer = await fs.readFile(url);
          } finally {
            await fs.unlink(url).catch(() => {});
          }
          if (!buffer) {
            return next(
              new AppError(
                'Failed to read media. Please try again.',
                500,
                ErrorCodes.INTERNAL_ERROR,
              ),
            );
          }
          const uploaded = await uploadToCloudinary(buffer, 'posts');
          url = uploaded?.url || null;
          publicId = uploaded?.publicId || null;
          if (!url) {
            return next(new AppError('Failed to upload media. Please try again.', 500));
          }
        }
        mediaGallery.push({
          url,
          publicId,
          type: isImage ? 'image' : isVideo ? 'video' : 'file',
        });
      }
      if (mediaGallery.length > 0) {
        mediaUrl = mediaGallery[0].url;
        mediaPublicId = mediaGallery[0].publicId || null;
        const allTypes = new Set(mediaGallery.map((m) => m.type));
        mediaType =
          allTypes.size === 1
            ? allTypes.has('image')
              ? 'image'
              : allTypes.values().next().value
            : 'media';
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
    const context = getContextFromPost({ content: content || '', topic: normalizedPostType });
    const moderation = await moderateContent(content || '', {
      language: 'auto',
      context,
      authorId: userId,
    });

    const newPost = new Post({
      author: userId,
      content,
      topic: normalizedPostType,
      mediaUrl,
      mediaPublicId,
      mediaType,
      link: linkData,
      title,
      poll: parsedPoll,
      targetThreads: parsedTargetThreads,
      integrationSourcePost: integrationSourceDoc?._id || null,
      visionHorizon: normalizedVisionHorizon,
      aiLabel: aiResult.label,
      aiScore: aiResult.score,
      aiDeclaration: parsedAiDeclaration || undefined,
      visibility,
    });
    if (typeof newPost.mediaGallery !== 'undefined' && Array.isArray(newPost.mediaGallery)) {
      if (mediaGallery && mediaGallery.length > 0) {
        newPost.mediaGallery = mediaGallery;
      }
    }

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

    // Modalità AI_MODERATION_MODE=async: il contenuto resta in revisione
    // finché il worker non applica l'esito dell'analisi AI.
    if (req.aiModeration?.defer) {
      newPost.status = 'hidden_pending_review';
    }

    await newPost.save();
    try {
      await syncPostCreateOrUpdate(newPost);
    } catch {}

    if (req.aiModeration?.defer) {
      enqueueAiModeration({
        targetType: 'post',
        targetId: newPost._id,
        text: content,
        imageUrls: mediaGallery?.map((media) => media?.url).filter(Boolean) || [],
      }).catch((err) =>
        logger.warn('[AIModeration] accodamento analisi post fallito', { error: err.message }),
      );
    }

    setImmediate(() => {
      Promise.resolve()
        .then(async () => {
          const contentText = String(newPost?.content || '');
          const { score } = heuristicAIScore(contentText);
          if (!(score > 65)) return;

          await Post.updateOne({ _id: newPost._id }, { $set: { aiFlag: true, aiScore: score } });

          await updateShadowScore(userId, 'aiGeneratedContent');

          await Promise.allSettled([invalidateUserFeed(userId), invalidateFeed(userId)]);
        })
        .catch(() => {});
    });

    await track('post_created', userId, { topic: normalizedPostType }, req);

    await UserThreadStatus.create({
      user: userId,
      post: newPost._id,
      isSubscribed: true,
      lastReadAt: new Date(),
    });

    await newPost.populate('author', 'username profileImage');
    await newPost.populate({
      path: 'integrationSourcePost',
      select: 'title content createdAt author',
      populate: { path: 'author', select: 'username profileImage' },
    });

    invalidateCachePattern('cache:GET:/feed:*').catch(() => {});
    try {
      await invalidateUserFeed(userId);
      const followerDocs = await Follow.find({ following: userId }).select('follower').lean();
      for (const doc of followerDocs) {
        if (doc?.follower) await invalidateUserFeed(doc.follower.toString());
      }
    } catch {}

    res.status(201).json({
      success: true,
      post: newPost,
      message: req.aiModeration?.defer
        ? 'Post created, pending AI review'
        : 'Post created successfully',
      moderation,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Recupera un singolo post per ID (pubblico, senza auth).
 * Usato per permettere agli ospiti di visualizzare i thread condivisi.
 * Rispetta la visibilità del post: gli ospiti vedono solo i post pubblici.
 */
export const getPostById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const visibilityFilter = await buildVisibilityFilter(req.userId || null);
    const post = await Post.findOne({
      $and: [{ _id: id }, visibilityFilter],
    })
      .populate('author', 'username profileImage')
      .populate({
        path: 'integrationSourcePost',
        select: 'title content createdAt author',
        populate: { path: 'author', select: 'username profileImage' },
      })
      .populate({
        path: 'comments',
        match: { status: { $ne: 'hidden_pending_review' } },
        options: { sort: { createdAt: -1 }, limit: 2 },
        populate: { path: 'author', select: 'username profileImage' },
      })
      .lean();

    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    const likesCount = await Like.countDocuments({ post: post._id });
    const commentsCount = await Comment.countDocuments({ post: post._id });
    const sharesCount = Array.isArray(post.shares) ? post.shares.length : 0;

    return res.status(200).json({
      success: true,
      message: 'Post retrieved successfully',
      data: {
        ...post,
        likesCount,
        commentsCount,
        sharesCount,
        isLikedByMe: false,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getPostAIAnalysis = async (req, res, next) => {
  try {
    const postId = req.params.id;
    const post = await Post.findById(postId).select('content aiFlag aiScore').lean();
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    const { label } = heuristicAIScore(String(post.content || ''));

    return res.status(200).json({
      aiFlag: Boolean(post.aiFlag),
      aiScore: post.aiScore ?? null,
      label,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Recupera i post per il feed/home.
 */
export const getPosts = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const cursor = req.query.cursor || null;
    const { username } = req.query;

    if (!req.userId) {
      return next(new AppError('Authentication required', 401));
    }

    if (username) {
      const user = await User.findOne({ username });
      if (!user) {
        return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
      }
      const visibilityFilter = await buildVisibilityFilter(req.userId);
      const posts = await Post.find({
        $and: [{ author: user._id, status: 'published' }, visibilityFilter],
      })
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

      const processedPosts = await Promise.all(
        posts.map(async (post) => {
          const [likesCount, likedByMe, recentLikeDocs] = await Promise.all([
            Like.countDocuments({ post: post._id }),
            Like.exists({ liker: req.userId, post: post._id }),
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

      await track('feed_viewed', req.userId || null, {}, req);

      return res.status(200).json({
        success: true,
        posts: processedPosts,
        nextCursor,
        hasMore,
      });
    }

    const cacheKeySeg = `${cursor || 'start'}:${limit}`;
    const cached = await getCachedFeed(req.userId, cacheKeySeg);
    if (cached) {
      return res.status(200).json(cached);
    }

    const {
      data: feed,
      nextCursor,
      hasMore,
    } = await buildAntiCartelFeedCursor(req.userId, {
      cursor,
      limit,
    });

    const processedPosts = await Promise.all(
      feed.map(async (post) => {
        const [likesCount, likedByMe, recentLikeDocs] = await Promise.all([
          Like.countDocuments({ post: post._id }),
          Like.exists({ liker: req.userId, post: post._id }),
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

    await track('feed_viewed', req.userId || null, {}, req);

    const payload = {
      success: true,
      posts: processedPosts,
      nextCursor,
      hasMore,
    };
    try {
      await setCachedFeed(req.userId, cacheKeySeg, payload);
    } catch {}

    res.status(200).json(payload);
  } catch (error) {
    next(error);
  }
};
