import Post from '../models/post.model.js';
import User from '../models/user.model.js';
import { uploadOnCloudinary } from '../config/cloudinary.js';
import { isValidContrib } from '../utils/moderation.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import logger from '../utils/logger.js';
import UserThreadStatus from '../models/userThreadStatus.model.js';
import { fetchUrlMetadata } from '../utils/urlMetadata.js';
import { engagementQueue } from '../queues/engagementQueue.js';
import { cache } from '../config/redis.js';
import { invalidatePattern as invalidateCachePattern } from '../utils/cache.js';
import { createNotification } from '../utils/notificationHelper.js';
import os from 'os';
import path from 'path';
import fs from 'fs';
import { queueMediaProcessing } from '../queues/mediaQueue.js';
import { track } from '../utils/analytics.js';
import { detectLanguage, translatePost as translatePostService, translateText } from '../services/translator.js';
import { detectAIContent } from '../services/aiDetector.js';
import { moderateContent, getContextFromPost } from '../services/contentModerator.js';
import { buildAntiCartelFeed, updateInteractionHistory, calculateInteractionScore } from '../services/engagementScore.js';

/**
 * Crea un nuovo post con immagine o video.
 * @param {Object} req - Richiesta Express con req.file
 * @param {Object} res - Risposta Express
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
    const userId = req.userId; // Dal middleware isAuth

    // Content is required unless it's a poll or media-only post?
    // User might post just a title and media?
    // Existing check:
    if (!content && !req.file && !bodyMediaUrl && !poll) {
      return next(
        new AppError('Content, media, or poll is required', 400, ErrorCodes.VALIDATION_ERROR),
      );
    }

    const validation = isValidContrib(content || ''); // Allow empty content if other fields present
    if (!validation.valid) {
      return next(new AppError(validation.reason, 400, ErrorCodes.VALIDATION_ERROR));
    }

    let mediaUrl = null;
    let mediaType = null;
    let linkData = null;
    let parsedTargetThreads = [];
    let parsedPoll = null;

    // Parse targetThreads if sent as string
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

    // Parse poll if sent as string
    if (poll) {
      try {
        parsedPoll = typeof poll === 'string' ? JSON.parse(poll) : poll;
      } catch (_e) {
        logger.warn(`Invalid poll format: ${poll}`);
      }
    }

    // Gestione upload file se presente
    if (req.file) {
      // Scrive buffer su file temporaneo, elabora con Sharp, poi carica versione ottimizzata
      const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'vybe-post-'));
      const filenameSafe = req.file.sanitizedOriginalName || 'upload.bin';
      const tmpInputPath = path.join(tmpDir, filenameSafe);
      await fs.promises.writeFile(tmpInputPath, req.file.buffer);

      queueMediaProcessing('postImage', tmpInputPath, tmpDir, null).catch(() => {});
      const uploadResult = await uploadOnCloudinary(tmpInputPath);

      if (!uploadResult) {
        return next(
          new AppError('Failed to upload media. Please try again.', 500, ErrorCodes.INTERNAL_ERROR),
        );
      }

      mediaUrl = uploadResult.secure_url;
      mediaType = uploadResult.resource_type; // 'image' o 'video'

      // Placeholder for Audio Transcription (as requested)
      if (mediaType === 'video' || req.file.mimetype.startsWith('audio/')) {
        // In a real implementation with API keys:
        // const transcription = await speechToTextService(req.file.path);
        // newPost.transcription = transcription;
        // For now, we just note that this feature is ready to be plugged in.
        logger.info(
          `Media uploaded. Ready for transcription service integration for: ${req.file.originalname}`,
        );
      }
    } else if (bodyMediaType === 'link' && bodyMediaUrl) {
      mediaType = 'link';

      // Fetch OGP data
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

      linkData = {
        url: bodyMediaUrl,
        preview,
      };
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
      try {
        newPost.language = await detectLanguage(content);
      } catch {
        newPost.language = 'unknown';
      }
    }

    if (moderation.action === 'hide') {
      newPost.status = 'hidden_pending_review';
      newPost.moderationFlag = true;
    } else if (moderation.action === 'warn' || moderation.action === 'flag') {
      newPost.moderationFlag = true;
    }

    await newPost.save();

    await track('post_created', userId, { topic: topic || 'insight' }, req);

    // Subscribe author to their own thread
    await UserThreadStatus.create({
      user: userId,
      post: newPost._id,
      isSubscribed: true,
      lastReadAt: new Date(),
    });

    // Populate author info before returning
    await newPost.populate('author', 'username profileImage');

    // Invalida cache feed (tutte le varianti di query)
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
 * Vota in un sondaggio.
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 */
export const votePoll = async (req, res, next) => {
  try {
    const postId = req.params.id;
    const { optionId } = req.body;
    const userId = req.userId;

    const post = await Post.findById(postId);
    if (!post || !post.poll) {
      return next(new AppError('Poll not found', 404, ErrorCodes.NOT_FOUND));
    }

    // Check if user already voted
    const hasVoted = post.poll.options.some((opt) =>
      opt.votes.some((v) => v.user.toString() === userId),
    );

    if (hasVoted) {
      return next(new AppError('You have already voted', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const option = post.poll.options.id(optionId);
    if (!option) {
      return next(new AppError('Option not found', 404, ErrorCodes.NOT_FOUND));
    }

    option.votes.push({ user: userId });
    await post.save();

    res.status(200).json({
      success: true,
      message: 'Vote recorded',
      poll: post.poll,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Esporta i risultati di un sondaggio in formato CSV.
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 */
export const exportPollToCSV = async (req, res, next) => {
  try {
    const postId = req.params.id;
    const post = await Post.findById(postId).populate({
      path: 'poll.options.votes.user',
      select: 'username email',
    });

    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    if (!post.poll || !post.poll.options) {
      return next(new AppError('No poll found in this post', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const poll = post.poll;

    // Header CSV
    const csvRows = [
      ['ID Risposta', 'Timestamp', 'Domanda', 'Risposta Fornita', 'Utente'].join(','),
    ];

    // Data processing
    poll.options.forEach((option) => {
      if (option.votes && option.votes.length > 0) {
        option.votes.forEach((vote) => {
          // Safety check if user is populated or null (deleted user)
          const username = vote.user ? vote.user.username : 'Unknown User';

          // Escape quotes for CSV format
          const question = `"${poll.question.replace(/"/g, '""')}"`;
          const answer = `"${option.text.replace(/"/g, '""')}"`;
          const timestamp = vote.votedAt
            ? new Date(vote.votedAt).toISOString()
            : new Date().toISOString();

          const row = [vote._id, timestamp, question, answer, username];
          csvRows.push(row.join(','));
        });
      }
    });

    const csvString = csvRows.join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="poll_results_${postId}.csv"`);
    res.status(200).send(csvString);
  } catch (error) {
    next(error);
  }
};

/**
 * Recupera tutti i post per il feed.
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 * @param {Function} next - Middleware next
 */
export const getPosts = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const page = Math.max(parseInt(req.query.page) || 1, 1);

    const { username } = req.query;

    // Authentication Check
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

/**
 * Recupera i post degli utenti seguiti.
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 * @param {Function} next - Middleware next
 */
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

/**
 * Aggiorna la foto profilo dell'utente.
 * @param {Object} req - Richiesta Express con req.file
 * @param {Object} res - Risposta Express
 * @param {Function} next - Middleware next
 */
export const updateProfilePicture = async (req, res, next) => {
  try {
    const userId = req.userId;

    if (!req.file) {
      return next(new AppError('No file uploaded', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const uploadResult = await uploadOnCloudinary(req.file.path);

    if (!uploadResult) {
      return next(
        new AppError(
          'Failed to upload profile picture. Please try again.',
          500,
          ErrorCodes.INTERNAL_ERROR,
        ),
      );
    }

    // Aggiorna il modello User con il nuovo URL
    await User.findByIdAndUpdate(userId, { profileImage: uploadResult.secure_url }, { new: true });

    res.status(200).json({
      success: true,
      profileImage: uploadResult.secure_url,
      message: 'Profile picture updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Mette o toglie il like a un post.
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 * @param {Function} next - Middleware next
 */
export const likePost = async (req, res, next) => {
  try {
    const postId = req.params.id;
    const userId = req.userId;

    const post = await Post.findById(postId);
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    const isLiked = post.likes.some((id) => id.toString() === userId.toString());

    if (isLiked) {
      // Unlike
      post.likes = post.likes.filter((id) => id.toString() !== userId);
    } else {
      post.likes.push(userId);
      await track('post_liked', userId, { postId: post._id.toString() }, req);
      if (post.author.toString() !== userId.toString()) {
        createNotification('like', userId, post.author, post._id, 'Post').catch(() => {});
      }
      try {
        await updateInteractionHistory(userId, post.author);
        const inc = await calculateInteractionScore(userId, post.author, 'like');
        if (inc > 0) {
          await User.findByIdAndUpdate(userId, { $inc: { engagementScore: inc } });
        }
      } catch (_) {}
    }

    // Persisti la modifica ai like
    await post.save();
    // Fire-and-forget: non blocca la response
    engagementQueue.add('update', { postId: post._id.toString() });
    await cache.del(`top_posts:${req.userId}`);
    // Popola i likes per restituire i dati aggiornati
    await post.populate('likes', 'username profileImage');

    res.status(200).json({
      success: true,
      likes: post.likes,
      message: isLiked ? 'Post unliked' : 'Post liked',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Recupera la lista completa dei like di un post.
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 */
export const getPostLikes = async (req, res, next) => {
  try {
    const postId = req.params.id;

    const post = await Post.findById(postId).populate('likes', 'username profileImage name');

    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    res.status(200).json({
      success: true,
      likes: post.likes,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Recupera i post con più interazioni (like + commenti) dai thread seguiti.
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 * @param {Function} next - Middleware next
 */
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

    // Aggregation pipeline per calcolare lo score e ordinare
    const posts = await Post.aggregate([
      {
        $match: {
          author: { $in: following },
        },
      },
      {
        $addFields: {
          likesCount: { $size: '$likes' },
          commentsCount: { $size: '$comments' },
          interactionScore: {
            $add: [{ $size: '$likes' }, { $size: '$comments' }],
          },
        },
      },
      {
        $sort: { interactionScore: -1 },
      },
      {
        $limit: 20,
      },
    ]);

    // Popolazione manuale dopo l'aggregazione (poiché aggregate restituisce oggetti plain)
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
      likes: undefined, // Ottimizzazione payload
    }));

    await cache.set(cacheKey, processedPosts, 60); // TTL 60s
    res.status(200).json({
      success: true,
      posts: processedPosts,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Recupera l'anteprima di un link (Open Graph).
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 */
export const getLinkPreview = async (req, res, next) => {
  try {
    const { url } = req.body;

    if (!url) {
      return next(new AppError('URL is required', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const metadata = await fetchUrlMetadata(url);

    res.status(200).json({
      success: true,
      metadata,
    });
  } catch (error) {
    // Don't fail hard if metadata fetch fails, just return partial/empty or specific error
    logger.warn(`Failed to fetch metadata for ${req.body.url}: ${error.message}`);
    res.status(200).json({
      success: false,
      message: 'Could not fetch link preview',
      metadata: { url: req.body.url },
    });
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

    const filter = {
      $text: { $search: q.trim() },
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

export const translatePostController = async (req, res, next) => {
  try {
    const { id } = req.params;
    const targetLang = String(req.query.lang || req.preferredLang || 'en').split('-')[0];

    const post = await Post.findById(id)
      .populate('author', 'username profileImage')
      .populate({
        path: 'comments',
        options: { sort: { createdAt: -1 } },
        populate: { path: 'author', select: 'username profileImage' },
      });
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    const translated = await translatePostService(post.toObject(), targetLang);
    const sourceLang =
      post.language && post.language !== 'unknown'
        ? post.language
        : await detectLanguage(post.content || '');

    res.setHeader('X-Translation-Source', 'libretranslate');
    res.setHeader('X-Source-Lang', sourceLang || 'unknown');

    return res.status(200).json({
      success: true,
      message: 'Translated',
      post: translated,
    });
  } catch (error) {
    next(error);
  }
};

export const translateCommentController = async (req, res, next) => {
  try {
    const { id, commentId } = req.params;
    const targetLang = String(req.query.lang || req.preferredLang || 'en').split('-')[0];

    const post = await Post.findById(id).select('_id');
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    const commentDoc = await (await import('../models/comment.model.js')).default.findById(
      commentId,
    );
    if (!commentDoc || String(commentDoc.post) !== String(post._id)) {
      return next(new AppError('Comment not found', 404, ErrorCodes.NOT_FOUND));
    }

    const sourceLang =
      commentDoc.language && commentDoc.language !== 'unknown'
        ? commentDoc.language
        : await detectLanguage(commentDoc.content || '');

    const translated = await (await translateText(commentDoc.content || '', targetLang, sourceLang));

    res.setHeader('X-Translation-Source', 'libretranslate');
    res.setHeader('X-Source-Lang', sourceLang || 'unknown');

    return res.status(200).json({
      success: true,
      message: 'Translated',
      comment: {
        ...commentDoc.toObject(),
        originalContent: commentDoc.content || '',
        content: translated,
      },
    });
  } catch (error) {
    next(error);
  }
};
