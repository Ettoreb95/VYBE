import crypto from 'crypto';
import CircuitBreaker from 'opossum';
import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import logger from '../utils/logger.js';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import Like from '../models/like.model.js';
import InteractionHistory from '../models/interactionHistory.model.js';
import { track } from '../utils/analytics.js';
import { buildAntiCartelFeedCursor } from '../services/engagementScore.js';
import {
  getCachedFeed,
  setCachedFeed,
  getCachedMlRanking,
  setCachedMlRanking,
} from '../services/feedCache.service.js';

let feedMlRequestsTotal = { inc: () => {} };
let feedMlServedTotal = { inc: () => {} };
let feedMlRatio = { set: () => {} };
try {
  const m = await import('../utils/metrics.js');
  if (m?.feedMlRequestsTotal?.inc) feedMlRequestsTotal = m.feedMlRequestsTotal;
  if (m?.feedMlServedTotal?.inc) feedMlServedTotal = m.feedMlServedTotal;
  if (m?.feedMlRatio?.set) feedMlRatio = m.feedMlRatio;
} catch {}

let _mlReq = 0;
let _mlServed = 0;
function recordMlUsage(used) {
  _mlReq += 1;
  if (used) _mlServed += 1;
  try {
    feedMlRequestsTotal.inc();
    if (used) feedMlServedTotal.inc();
    feedMlRatio.set((_mlServed / Math.max(_mlReq, 1)) * 100);
  } catch {}
}

function sha256Hex(input) {
  return crypto
    .createHash('sha256')
    .update(String(input || ''), 'utf8')
    .digest('hex');
}

function normalizePythonBaseUrl() {
  const raw =
    String(process.env.PYTHON_SIDECAR_URL || process.env.PYTHON_SERVICE_URL || '').trim() ||
    'http://localhost:5000';
  return raw.replace(/\/+$/, '');
}

async function recommendViaPython({ userId, posts }) {
  const base = normalizePythonBaseUrl();
  const url = `${base}/api/v1/recommend`;
  const payload = {
    user_id: String(userId),
    posts: (posts || []).map((p) => ({
      id: String(p._id || p.id || ''),
      title: String(p.title || ''),
      body: String(p.content || ''),
      tags: [String(p.topic || '')].filter(Boolean),
    })),
    user_profile: null,
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`PYTHON_RECOMMEND_FAILED_${res.status}`);
  const data = await res.json().catch(() => null);
  if (!data || data.success !== true || !Array.isArray(data.data)) return [];
  return data.data;
}

const recommendBreaker = new CircuitBreaker(recommendViaPython, {
  timeout: 2000,
  errorThresholdPercentage: 50,
  resetTimeout: 15_000,
});

function applyRanking(posts, rankedIds) {
  if (!Array.isArray(posts) || posts.length === 0) return posts;
  if (!Array.isArray(rankedIds) || rankedIds.length === 0) return posts;
  const idx = new Map(rankedIds.map((id, i) => [String(id), i]));
  return [...posts].sort((a, b) => {
    const ai = idx.has(String(a._id)) ? idx.get(String(a._id)) : Number.POSITIVE_INFINITY;
    const bi = idx.has(String(b._id)) ? idx.get(String(b._id)) : Number.POSITIVE_INFINITY;
    if (ai !== bi) return ai - bi;
    return 0;
  });
}

async function getUserInteractionCount(userId) {
  try {
    const out = await InteractionHistory.aggregate([
      {
        $match: {
          userId: typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId,
        },
      },
      { $group: { _id: null, total: { $sum: '$count' } } },
    ]);
    const n = Array.isArray(out) && out[0]?.total != null ? Number(out[0].total) : 0;
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export const getFeed = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const cursor = req.query.cursor || null;
    const { username } = req.query;

    if (!req.userId) {
      return next(new AppError('Authentication required', 401, ErrorCodes.AUTH_REQUIRED));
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
          path: 'integrationSourcePost',
          select: 'title content createdAt author',
          populate: { path: 'author', select: 'username profileImage' },
        })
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

      await track('feed_viewed', req.userId || null, { scope: 'profile' }, req);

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
      data: baseFeed,
      nextCursor,
      hasMore,
    } = await buildAntiCartelFeedCursor(req.userId, {
      cursor,
      limit,
    });

    let feed = baseFeed;
    let usedMl = false;

    const interactionCount = await getUserInteractionCount(req.userId);
    if (interactionCount >= 5) {
      const signature = sha256Hex(
        `${cacheKeySeg}:${(baseFeed || []).map((p) => String(p._id)).join(',')}`,
      );
      const cachedMl = await getCachedMlRanking(req.userId, signature);
      if (cachedMl?.rankedIds?.length) {
        feed = applyRanking(baseFeed, cachedMl.rankedIds);
        usedMl = true;
      } else {
        try {
          const ranked = await recommendBreaker.fire({ userId: req.userId, posts: baseFeed });
          const rankedIds = Array.isArray(ranked) ? ranked.map((r) => r.id).filter(Boolean) : [];
          if (rankedIds.length) {
            await setCachedMlRanking(req.userId, signature, { rankedIds });
            feed = applyRanking(baseFeed, rankedIds);
            usedMl = true;
          }
        } catch (e) {
          logger.warn('feed.ml_fallback', { userId: req.userId, reason: e?.message || String(e) });
        }
      }
    }

    recordMlUsage(usedMl);
    logger.info('feed.rank_source', { userId: req.userId, usedMl, interactionCount });

    // Le integrazioni espongono il post sorgente per il collegamento al thread originale.
    if (feed.length > 0) {
      await Post.populate(feed, {
        path: 'integrationSourcePost',
        select: 'title content createdAt author',
        populate: { path: 'author', select: 'username profileImage' },
      });
    }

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

    await track('feed_viewed', req.userId || null, { usedMl }, req);

    const payload = {
      success: true,
      posts: processedPosts,
      nextCursor,
      hasMore,
      usedMl,
    };
    try {
      await setCachedFeed(req.userId, cacheKeySeg, payload);
    } catch {}

    return res.status(200).json(payload);
  } catch (error) {
    return next(error);
  }
};

export default { getFeed };
