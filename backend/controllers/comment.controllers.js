import Comment from '../models/comment.model.js';
import Post from '../models/post.model.js';
import { isValidContrib } from '../utils/moderation.js';
import { moderateContent } from '../services/contentModerator.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import logger from '../utils/logger.js';

import UserThreadStatus from '../models/userThreadStatus.model.js';

import { emitToUserRoom, getUserSocketIds } from '../socketHandlers/presenceHandler.js';
import { createNotification } from '../utils/notificationHelper.js';
import { detectLanguage } from '../services/translator.js';
import {
  updateInteractionHistory,
  calculateInteractionScore,
} from '../services/engagementScore.js';
import { invalidateUserFeed } from '../services/feedCache.service.js';
import { enqueueAiModeration } from '../queues/pythonQueue.js';
import Contribution from '../models/contribution.model.js';
import { incrementTopicMetric } from '../services/reputationService.js';

export const createComment = async (req, res, next) => {
  try {
    const { content, postId, category } = req.body;
    const userId = req.userId;

    if (!content || !postId) {
      return next(
        new AppError('Content and Post ID are required', 400, ErrorCodes.VALIDATION_ERROR),
      );
    }

    const validation = isValidContrib(content);
    if (!validation.valid) {
      return next(new AppError(validation.reason, 400, ErrorCodes.VALIDATION_ERROR));
    }

    const moderation = await moderateContent(content || '', {
      language: 'auto',
      context: category || 'integrazione',
      authorId: userId,
    });
    if (moderation.action === 'hide') {
      return res.status(201).json({
        success: true,
        message: 'Commento nascosto in attesa di revisione',
        moderation,
      });
    }

    // Verifica esistenza post PRIMA di creare/salvare il commento
    const post = await Post.findById(postId);
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    const newComment = new Comment({
      content,
      author: userId,
      post: postId,
      category: category || 'integrazione',
    });

    // Modalità AI_MODERATION_MODE=async: il commento resta in revisione
    // finché il worker non applica l'esito dell'analisi AI.
    if (req.aiModeration?.defer) {
      newComment.status = 'hidden_pending_review';
    }

    if (content && content.trim().length > 0) {
      try {
        newComment.language = await detectLanguage(content);
      } catch {
        newComment.language = 'unknown';
      }
    }

    await newComment.save();

    if (req.aiModeration?.defer) {
      enqueueAiModeration({ targetType: 'comment', targetId: newComment._id, text: content }).catch(
        (err) =>
          logger.warn('[AIModeration] accodamento analisi commento fallito', {
            error: err.message,
          }),
      );
    }

    post.comments.push(newComment._id);
    post.updatedAt = new Date(); // Force update for thread sorting
    await post.updateEngagementScore();
    // Affianca Contribution model per nuove funzionalità
    try {
      const typeMap = {
        integrazione: 'integrazione_tecnica',
        visione: 'visione_alternativa',
        domanda: 'domanda_professionale',
        fonte: 'fonte_riferimento',
      };
      const contribType = typeMap[category || 'integrazione'] || 'integrazione_tecnica';
      await Contribution.create({
        author: userId,
        post: postId,
        topic: post.topic,
        type: contribType,
        content,
      });
      await incrementTopicMetric(userId, post.topic, 'contributionsCount', 1);
    } catch (_) {}
    // Update engagement interaction history and user engagement score
    try {
      if (post.author.toString() !== userId.toString()) {
        await updateInteractionHistory(userId, post.author);
        const inc = await calculateInteractionScore(userId, post.author, 'comment');
        if (inc > 0) {
          await import('../models/user.model.js').then(({ default: User }) =>
            User.findByIdAndUpdate(userId, { $inc: { engagementScore: inc } }),
          );
        }
      }
    } catch (_) {}

    // Update UserThreadStatus for the commenter (subscribe and mark read)
    await UserThreadStatus.findOneAndUpdate(
      { user: userId, post: postId },
      {
        isSubscribed: true,
        lastReadAt: new Date(),
      },
      { upsert: true, new: true },
    );

    // Update UserThreadStatus for the post author (subscribe if not already, but don't mark read if not them)
    if (post.author.toString() !== userId) {
      await UserThreadStatus.findOneAndUpdate(
        { user: post.author, post: postId },
        { isSubscribed: true }, // Ensure author is subscribed
        { upsert: true },
      );
    }

    await newComment.populate('author', 'username profileImage');
    try {
      await invalidateUserFeed(userId);
      await invalidateUserFeed(post.author.toString());
    } catch {}

    // Real-time notification to subscribed users
    // Find all users subscribed to this post (excluding the commenter)
    // I commenti in revisione AI non vengono notificati finché non sono pubblicati.
    const subscribers = req.aiModeration?.defer
      ? []
      : await UserThreadStatus.find({
          post: postId,
          isSubscribed: true,
          user: { $ne: userId },
        }).select('user');

    await Promise.all(
      subscribers.map(async (sub) => {
        const socketIds = await getUserSocketIds(sub.user.toString());
        if (socketIds.length > 0) {
          const { io } = await import('../socketServer.js');
          emitToUserRoom(io, sub.user.toString(), 'thread_updated', {
            threadId: postId,
            lastActivityAt: post.updatedAt,
            lastComment: {
              _id: newComment._id,
              content: newComment.content,
              author: {
                username: newComment.author.username,
                profileImage: newComment.author.profileImage,
              },
              createdAt: newComment.createdAt,
            },
          });
        }
      }),
    );

    if (post.author.toString() !== userId.toString() && !req.aiModeration?.defer) {
      // `ref` è la destinazione della notifica: deve puntare al POST (thread),
      // non al commento, altrimenti il click apre `/thread/<commentId>`.
      createNotification('comment', userId, post.author, post._id, 'Post').catch(() => {});
    }

    res.status(201).json({
      success: true,
      comment: newComment,
      message: req.aiModeration?.defer
        ? 'Comment added, pending AI review'
        : 'Comment added successfully',
      moderation,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteComment = async (req, res, next) => {
  try {
    const { commentId } = req.params;
    const userId = req.userId;

    const comment = await Comment.findById(commentId);

    if (!comment) {
      return next(new AppError('Comment not found', 404, ErrorCodes.NOT_FOUND));
    }

    if (comment.author.toString() !== userId.toString()) {
      return next(
        new AppError('You are not authorized to delete this comment', 403, ErrorCodes.FORBIDDEN),
      );
    }

    await Comment.findByIdAndDelete(commentId);

    // Remove comment reference from Post
    await Post.findByIdAndUpdate(comment.post, {
      $pull: { comments: commentId },
    });

    res.status(200).json({
      success: true,
      message: 'Comment deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const editComment = async (req, res, next) => {
  try {
    const { commentId } = req.params;
    const { content } = req.body;
    const userId = req.userId;

    if (!content) {
      return next(new AppError('Content is required', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const comment = await Comment.findById(commentId);

    if (!comment) {
      return next(new AppError('Comment not found', 404, ErrorCodes.NOT_FOUND));
    }

    if (comment.author.toString() !== userId.toString()) {
      return next(
        new AppError('You are not authorized to edit this comment', 403, ErrorCodes.FORBIDDEN),
      );
    }

    const validation = isValidContrib(content);
    if (!validation.valid) {
      return next(new AppError(validation.reason, 400, ErrorCodes.VALIDATION_ERROR));
    }

    comment.content = content;
    comment.isEdited = true;
    comment.editedAt = new Date();
    await comment.save();

    await comment.populate('author', 'username profileImage');

    res.status(200).json({
      success: true,
      comment,
      message: 'Comment updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const likeComment = async (req, res, next) => {
  try {
    const { commentId } = req.params;
    const userId = req.userId;

    const existing = await Comment.findById(commentId);
    if (!existing) {
      return next(new AppError('Comment not found', 404, ErrorCodes.NOT_FOUND));
    }
    const isLiked = existing.likes.includes(userId);
    const updated = await Comment.findByIdAndUpdate(
      commentId,
      isLiked ? { $pull: { likes: userId } } : { $addToSet: { likes: userId } },
      { new: true },
    );

    res.status(200).json({
      success: true,
      likes: updated.likes,
      likesCount: updated.likes.length,
      message: isLiked ? 'Comment unliked' : 'Comment liked',
    });
  } catch (error) {
    next(error);
  }
};

export const getComments = async (req, res, next) => {
  try {
    const { postId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const visibleFilter = { post: postId, status: { $ne: 'hidden_pending_review' } };
    const totalComments = await Comment.countDocuments(visibleFilter);

    const comments = await Comment.find(visibleFilter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('author', 'username profileImage')
      .lean();

    res.status(200).json({
      success: true,
      message: 'Comments retrieved successfully',
      data: {
        comments,
        totalComments,
        hasMore: totalComments > skip + comments.length,
        page,
        totalPages: Math.ceil(totalComments / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};
