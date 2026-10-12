import Post from '../../models/post.model.js';
import User from '../../models/user.model.js';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import { engagementQueue } from '../../queues/engagementQueue.js';
import { cache } from '../../config/redis.js';
import { track } from '../../utils/analytics.js';
import { createNotification } from '../../utils/notificationHelper.js';
import {
  updateInteractionHistory,
  calculateInteractionScore,
} from '../../services/engagementScore.js';
import { invalidateUserFeed } from '../../services/feedCache.service.js';
import Like from '../../models/like.model.js';
import Vybe from '../../models/vybe.model.js';
import Ispira from '../../models/ispira.model.js';
import { incrementTopicMetric, processIspiraCascade } from '../../services/reputationService.js';

export const likePost = async (req, res, next) => {
  try {
    const postId = req.params.id;
    const userId = req.userId;

    const post = await Post.findById(postId);
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    const isLiked = await Like.exists({ liker: userId, post: post._id });

    if (isLiked) {
      await Like.deleteOne({ liker: userId, post: post._id });
      try {
        await Vybe.deleteOne({ user: userId, post: post._id });
        await incrementTopicMetric(post.author, post.topic, 'vybeReceived', -1);
      } catch (_) {}
    } else {
      await Like.create({ liker: userId, post: post._id }).catch((err) => {
        if (err && err.code !== 11000) throw err;
      });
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
        await Vybe.create({
          user: userId,
          post: post._id,
          topic: post.topic,
          type: 'utile',
        }).catch((err) => {
          if (err && err.code !== 11000) throw err;
        });
        await incrementTopicMetric(post.author, post.topic, 'vybeReceived', 1);
      } catch (_) {}
    }

    engagementQueue.add('update', { postId: post._id.toString() });
    invalidateUserFeed(post.author.toString()).catch(() => {});
    await cache.del(`top_posts:${req.userId}`);
    const likeDocs = await Like.find({ post: post._id })
      .sort({ createdAt: 1 })
      .populate('liker', 'username profileImage')
      .lean();
    const likesUsers = likeDocs.map((d) => d.liker).filter(Boolean);

    res.status(200).json({
      success: true,
      likes: likesUsers,
      message: isLiked ? 'Post unliked' : 'Post liked',
    });
  } catch (error) {
    next(error);
  }
};

export const getPostLikes = async (req, res, next) => {
  try {
    const postId = req.params.id;
    const post = await Post.findById(postId);
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }
    const likeDocs = await Like.find({ post: post._id })
      .sort({ createdAt: 1 })
      .populate('liker', 'username profileImage name')
      .lean();
    const likesUsers = likeDocs.map((d) => d.liker).filter(Boolean);
    res.status(200).json({
      success: true,
      likes: likesUsers,
    });
  } catch (error) {
    next(error);
  }
};

export const sharePost = async (req, res, next) => {
  try {
    const postId = req.params.id;
    const userId = req.userId;
    const post = await Post.findById(postId);
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }
    const existing = await Ispira.exists({ user: userId, post: post._id });
    if (existing) {
      return res.status(200).json({
        success: true,
        message: 'Already shared',
      });
    }
    try {
      await Ispira.create({
        user: userId,
        post: post._id,
        originalAuthor: post.author,
        topic: post.topic,
        vybeAtShare: 0,
        contributionsAtShare: 0,
        ispiraChain: [],
      });
      // Mantieni contatore shares legacy per compatibilità engagement
      await Post.findByIdAndUpdate(post._id, { $addToSet: { shares: userId } });
    } catch (err) {
      if (err && err.code !== 11000) throw err;
    }
    try {
      await processIspiraCascade(userId, post.author, post.topic);
    } catch (_) {}
    engagementQueue.add('update', { postId: post._id.toString() });
    invalidateUserFeed(post.author.toString()).catch(() => {});
    res.status(201).json({
      success: true,
      message: 'Post shared',
    });
  } catch (error) {
    next(error);
  }
};

export const unsharePost = async (req, res, next) => {
  try {
    const postId = req.params.id;
    const userId = req.userId;

    const result = await Ispira.deleteOne({ user: userId, post: postId });
    if (result.deletedCount === 0) {
      return res.status(200).json({
        success: true,
        message: 'Not shared',
      });
    }

    // Rimuovi userId dall'array shares legacy del post
    await Post.findByIdAndUpdate(postId, { $pull: { shares: userId } });

    engagementQueue.add('update', { postId: postId.toString() });
    invalidateUserFeed(userId).catch(() => {});

    res.status(200).json({
      success: true,
      message: 'Post unshared',
    });
  } catch (error) {
    next(error);
  }
};

export const votePoll = async (req, res, next) => {
  try {
    const postId = req.params.id;
    const { optionId } = req.body;
    const userId = req.userId;

    const post = await Post.findById(postId);
    if (!post || !post.poll) {
      return next(new AppError('Poll not found', 404, ErrorCodes.NOT_FOUND));
    }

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
    const csvRows = [
      ['ID Risposta', 'Timestamp', 'Domanda', 'Risposta Fornita', 'Utente'].join(','),
    ];

    poll.options.forEach((option) => {
      if (option.votes && option.votes.length > 0) {
        option.votes.forEach((vote) => {
          const username = vote.user ? vote.user.username : 'Unknown User';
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
