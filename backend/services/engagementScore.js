import mongoose from 'mongoose';
import CircuitBreaker from 'opossum';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import UserThreadStatus from '../models/userThreadStatus.model.js';
import InteractionHistory from '../models/interactionHistory.model.js';
import {
  getCachedFeed,
  setCachedFeed,
  getCachedAntiCartelFeed,
  setCachedAntiCartelFeed,
} from './feedCache.service.js';
import logger from '../utils/logger.js';
import { cache, execRedis } from '../config/redis.js';
import { buildVisibilityFilter } from '../utils/visibility.js';

function normalizePythonBaseUrl() {
  const raw =
    String(process.env.PYTHON_SIDECAR_URL || process.env.PYTHON_SERVICE_URL || '').trim() ||
    'http://localhost:5000';
  return raw.replace(/\/+$/, '');
}

function clamp01(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return null;
  return Math.max(0, Math.min(1, x));
}

function normalizeJsScore(jsScore) {
  const n = Number(jsScore);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return 1 - Math.exp(-n / 50);
}

async function fetchPythonScore({ userId, post }) {
  const base = normalizePythonBaseUrl();
  const url = `${base}/api/v1/recommend`;
  const payload = {
    user_id: String(userId),
    posts: [
      {
        id: String(post?._id || ''),
        title: String(post?.title || ''),
        body: String(post?.content || ''),
        tags: [String(post?.topic || '')].filter(Boolean),
      },
    ],
    user_profile: null,
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`PYTHON_SCORE_FAILED_${res.status}`);
  const data = await res.json().catch(() => null);
  const score = data?.data?.[0]?.score;
  return clamp01(score);
}

const pythonScoreBreaker = new CircuitBreaker(fetchPythonScore, {
  timeout: 2000,
  errorThresholdPercentage: 50,
  resetTimeout: 15_000,
});

export function getUserTier(user) {
  if (!user || !user.createdAt) return 'newbie';
  const ageDays = (Date.now() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays < 30) return 'newbie';
  if (ageDays <= 90) return 'rising';
  return 'veteran';
}

export async function calculateInteractionScore(actorId, targetUserId, type) {
  const WEIGHTS = { like: 1, comment: 3, share: 5 };
  const base = WEIGHTS[type] || 0;
  if (base === 0) return 0;

  let actor;
  let target;
  try {
    [actor, target] = await Promise.all([
      User.findById(actorId).lean(),
      User.findById(targetUserId).lean(),
    ]);
  } catch (err) {
    logger.error('calculateInteractionScore: DB read failed', { actorId, targetUserId, type, err });
    return base;
  }
  const actorTier = getUserTier(actor);
  const targetTier = getUserTier(target);

  let multiplier = 1;
  if (actorTier === 'veteran' && targetTier === 'newbie') multiplier *= 2.5;
  if (actorTier === 'newbie' && targetTier === 'veteran') multiplier *= 1.5;

  let pairCount7d = 0;
  try {
    const ih = await InteractionHistory.findOne({
      userId: actorId,
      targetUserId,
    })
      .select('events weeklyCount lastAt')
      .lean();

    const now = Date.now();
    const events = Array.isArray(ih?.events) ? ih.events : [];
    if (events.length > 0) {
      const cutoff7d = now - 7 * 24 * 60 * 60 * 1000;
      pairCount7d = events.filter((d) => {
        const t = new Date(d).getTime();
        return Number.isFinite(t) && t >= cutoff7d;
      }).length;
    } else if (ih?.lastAt) {
      const lastAt = new Date(ih.lastAt).getTime();
      if (Number.isFinite(lastAt) && now - lastAt <= 7 * 24 * 60 * 60 * 1000) {
        pairCount7d = Number(ih?.weeklyCount) || 0;
      }
    }
  } catch (err) {
    logger.error('calculateInteractionScore: InteractionHistory read failed', {
      actorId,
      targetUserId,
      err,
    });
  }

  if (pairCount7d > 5) {
    multiplier *= 0.2;
  }

  return base * multiplier;
}

export async function resetInteractionCounts(userId) {
  const cutoff7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  try {
    await InteractionHistory.updateMany({ userId }, { $pull: { events: { $lt: cutoff7d } } });
    await InteractionHistory.updateMany(
      { userId, lastAt: { $lt: cutoff7d } },
      { $set: { weeklyCount: 0 } },
    );
  } catch (err) {
    logger.error('resetInteractionCounts: DB update failed', { userId, err });
  }
}

export async function resetWeeklyInteractionCounts(userId) {
  return resetInteractionCounts(userId);
}

export async function updateInteractionHistory(actorId, targetUserId) {
  const now = new Date();
  try {
    await resetInteractionCounts(actorId);
  } catch (err) {
    logger.error('updateInteractionHistory: reset failed', { actorId, err });
  }

  try {
    await InteractionHistory.deleteMany({
      userId: actorId,
      lastAt: { $lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    });
  } catch (err) {
    logger.error('updateInteractionHistory: stale cleanup failed', { actorId, err });
  }

  try {
    const cutoff7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    await InteractionHistory.updateOne(
      { userId: actorId, targetUserId },
      {
        $inc: { count: 1, weeklyCount: 1 },
        $set: { lastAt: now },
        $push: { events: now },
        $pull: { events: { $lt: cutoff7d } },
      },
      { upsert: true },
    );
  } catch (err) {
    logger.error('updateInteractionHistory: upsert failed', {
      actorId,
      targetUserId,
      err,
    });
  }

  // Contatore differibile per l'invalidazione della cache anti-cartello.
  // Se Redis non è disponibile l'incremento è saltato: la revisione non
  // avanza e la cache anti-cartello del soggetto può restare stale fino alla
  // scadenza del TTL. L'esito non viene mai dichiarato riuscito se non lo è.
  //
  // NOTA (difetto aperto, fuori scope): l'upsert sopra NON garantisce che la
  // storia interazioni su Mongo sia stata scritta. Il conflitto $push/$pull
  // sullo stesso array `events` (Mongo error code 40) può far fallire
  // silenziosamente la scrittura: per questo non si dichiara "storia Mongo
  // già registrata".
  const revKey = `feed:anticartel:rev:${actorId}`;
  await execRedis(
    (c) => (typeof c.incr === 'function' ? c.incr(revKey) : c.sendCommand(['INCR', revKey])),
    { label: 'anticartel.rev.incr' },
  );
}

export async function buildAntiCartelFeed(userId, page = 1, limit = 20) {
  try {
    const safePage = Math.max(parseInt(page) || 1, 1);
    const cachedAnti = await getCachedAntiCartelFeed(userId, safePage);
    if (cachedAnti) return cachedAnti;
    const cached = await getCachedFeed(userId, safePage);
    if (cached) return cached;
    const safeLimit = Math.min(parseInt(limit) || 20, 100);
    const skip = (safePage - 1) * safeLimit;

    // Visibility: same logic as getPosts
    const subs = await UserThreadStatus.find({
      user: userId,
      isSubscribed: true,
      isHidden: false,
    })
      .select('post')
      .lean();
    const subscribedThreadIds = subs.map((s) => s.post);

    const visibilityCondition = {
      $or: [
        { targetThreads: { $exists: false } },
        { targetThreads: { $size: 0 } },
        { targetThreads: { $in: subscribedThreadIds } },
        { author: userId },
      ],
    };
    const postVisibilityFilter = await buildVisibilityFilter(userId);
    const viewerObjectId =
      typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;
    const interactionHistoryCollection =
      InteractionHistory?.collection?.name || 'interactionhistories';

    const pipeline = [
      { $match: { $and: [visibilityCondition, postVisibilityFilter, { status: 'published' }] } },
      {
        $lookup: {
          from: interactionHistoryCollection,
          let: { viewerId: viewerObjectId, authorId: '$author' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$userId', '$$viewerId'] },
                    { $eq: ['$targetUserId', '$$authorId'] },
                  ],
                },
              },
            },
            { $project: { events: 1, weeklyCount: 1, lastAt: 1 } },
          ],
          as: 'ih',
        },
      },
      {
        $addFields: {
          _ih: { $arrayElemAt: ['$ih', 0] },
        },
      },
      {
        $addFields: {
          _events: { $ifNull: ['$_ih.events', []] },
        },
      },
      {
        $addFields: {
          count1h: {
            $size: {
              $filter: {
                input: '$_events',
                as: 'd',
                cond: {
                  $gte: ['$$d', { $dateSubtract: { startDate: '$$NOW', unit: 'hour', amount: 1 } }],
                },
              },
            },
          },
          count6h: {
            $size: {
              $filter: {
                input: '$_events',
                as: 'd',
                cond: {
                  $gte: ['$$d', { $dateSubtract: { startDate: '$$NOW', unit: 'hour', amount: 6 } }],
                },
              },
            },
          },
          count24h: {
            $size: {
              $filter: {
                input: '$_events',
                as: 'd',
                cond: {
                  $gte: [
                    '$$d',
                    { $dateSubtract: { startDate: '$$NOW', unit: 'hour', amount: 24 } },
                  ],
                },
              },
            },
          },
          _count7dFromEvents: {
            $size: {
              $filter: {
                input: '$_events',
                as: 'd',
                cond: {
                  $gte: ['$$d', { $dateSubtract: { startDate: '$$NOW', unit: 'day', amount: 7 } }],
                },
              },
            },
          },
        },
      },
      {
        $addFields: {
          count7d: {
            $cond: [
              { $gt: ['$_count7dFromEvents', 0] },
              '$_count7dFromEvents',
              {
                $cond: [
                  {
                    $and: [
                      { $ifNull: ['$_ih.lastAt', false] },
                      {
                        $gte: [
                          '$_ih.lastAt',
                          { $dateSubtract: { startDate: '$$NOW', unit: 'day', amount: 7 } },
                        ],
                      },
                    ],
                  },
                  { $ifNull: ['$_ih.weeklyCount', 0] },
                  0,
                ],
              },
            ],
          },
        },
      },
      {
        $addFields: {
          diversityScore: {
            $switch: {
              branches: [
                { case: { $eq: [{ $size: '$ih' }, 0] }, then: 2 },
                { case: { $gt: ['$count7d', 10] }, then: -1 },
              ],
              default: 0,
            },
          },
          antiCartelPenalty: {
            $switch: {
              branches: [
                { case: { $gte: ['$count1h', 3] }, then: -8 },
                { case: { $gte: ['$count6h', 8] }, then: -5 },
                { case: { $gte: ['$count24h', 15] }, then: -3 },
                { case: { $gt: ['$count7d', 5] }, then: -1 },
              ],
              default: 0,
            },
          },
        },
      },
      {
        $lookup: {
          from: 'users',
          let: { authorId: '$author' },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$authorId'] } } },
            { $project: { shadowScore: 1 } },
          ],
          as: 'authorMeta',
        },
      },
      {
        $addFields: {
          _authorMeta: { $arrayElemAt: ['$authorMeta', 0] },
          _authorShadowScore: { $ifNull: ['$_authorMeta.shadowScore', 50] },
        },
      },
      {
        $addFields: {
          _feedPriorityMultiplier: {
            $switch: {
              branches: [
                { case: { $gte: ['$_authorShadowScore', 80] }, then: 1.2 },
                { case: { $gte: ['$_authorShadowScore', 60] }, then: 1.0 },
                { case: { $gte: ['$_authorShadowScore', 40] }, then: 0.7 },
                { case: { $gte: ['$_authorShadowScore', 20] }, then: 0.4 },
              ],
              default: 0.1,
            },
          },
          _aiMultiplier: { $cond: [{ $eq: ['$aiFlag', true] }, 0.3, 1] },
        },
      },
      {
        $addFields: {
          score: {
            $multiply: [
              { $add: ['$engagementScore', '$diversityScore', '$antiCartelPenalty'] },
              '$_feedPriorityMultiplier',
              '$_aiMultiplier',
            ],
          },
        },
      },
      { $sort: { score: -1, createdAt: -1 } },
      { $skip: skip },
      { $limit: safeLimit },
      // Proiezione preventiva per ridurre payload prima del join
      {
        $project: {
          content: 1,
          topic: 1,
          mediaUrl: 1,
          mediaType: 1,
          link: 1,
          title: 1,
          poll: 1,
          likes: 1,
          comments: 1,
          shares: 1,
          engagementScore: 1,
          visibility: 1,
          aiLabel: 1,
          aiFlag: 1,
          aiScore: 1,
          diversityScore: 1,
          createdAt: 1,
          author: 1,
          score: 1,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'author',
          foreignField: '_id',
          as: 'author',
        },
      },
      { $unwind: '$author' },
      {
        $project: {
          content: 1,
          topic: 1,
          mediaUrl: 1,
          mediaType: 1,
          link: 1,
          title: 1,
          poll: 1,
          likes: 1,
          comments: 1,
          shares: 1,
          engagementScore: 1,
          visibility: 1,
          aiLabel: 1,
          aiScore: 1,
          diversityScore: 1,
          createdAt: 1,
          author: { _id: 1, username: 1, profileImage: 1 },
          score: 1,
        },
      },
    ];

    const posts = await Post.aggregate(pipeline);
    await setCachedAntiCartelFeed(userId, safePage, posts);
    await setCachedFeed(userId, safePage, posts);
    return posts;
  } catch (err) {
    logger.error('buildAntiCartelFeed: pipeline failed', { userId, page, limit, err });
    return [];
  }
}

export async function buildAntiCartelFeedCursor(userId, { cursor = null, limit = 20 } = {}) {
  try {
    const safeLimit = Math.min(parseInt(limit) || 20, 100);

    // Visibility: same logic as getPosts
    const subs = await UserThreadStatus.find({
      user: userId,
      isSubscribed: true,
      isHidden: false,
    })
      .select('post')
      .lean();
    const subscribedThreadIds = subs.map((s) => s.post);

    const visibilityCondition = {
      $or: [
        { targetThreads: { $exists: false } },
        { targetThreads: { $size: 0 } },
        { targetThreads: { $in: subscribedThreadIds } },
        { author: userId },
      ],
    };

    const postVisibilityFilter = await buildVisibilityFilter(userId);

    // Decode cursor: "score|createdAtISO|id"
    let scoreCursor = null;
    let createdAtCursor = null;
    if (cursor && typeof cursor === 'string') {
      const parts = cursor.split('|');
      if (parts.length >= 3) {
        const s = Number(parts[0]);
        scoreCursor = isNaN(s) ? null : s;
        const d = new Date(parts[1]);
        createdAtCursor = isNaN(d.getTime()) ? null : d;
      }
    }

    const cursorMatch =
      scoreCursor !== null && createdAtCursor
        ? {
            $or: [
              { score: { $lt: scoreCursor } },
              {
                $and: [{ score: { $eq: scoreCursor } }, { createdAt: { $lt: createdAtCursor } }],
              },
            ],
          }
        : {};
    const viewerObjectId =
      typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;
    const interactionHistoryCollection =
      InteractionHistory?.collection?.name || 'interactionhistories';

    const pipeline = [
      // 1) Filtra visibilità e stato published
      { $match: { $and: [visibilityCondition, postVisibilityFilter, { status: 'published' }] } },
      {
        $lookup: {
          from: interactionHistoryCollection,
          let: { viewerId: viewerObjectId, authorId: '$author' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$userId', '$$viewerId'] },
                    { $eq: ['$targetUserId', '$$authorId'] },
                  ],
                },
              },
            },
            { $project: { events: 1, weeklyCount: 1, lastAt: 1 } },
          ],
          as: 'ih',
        },
      },
      {
        $addFields: {
          _ih: { $arrayElemAt: ['$ih', 0] },
        },
      },
      {
        $addFields: {
          _events: { $ifNull: ['$_ih.events', []] },
        },
      },
      {
        $addFields: {
          count1h: {
            $size: {
              $filter: {
                input: '$_events',
                as: 'd',
                cond: {
                  $gte: ['$$d', { $dateSubtract: { startDate: '$$NOW', unit: 'hour', amount: 1 } }],
                },
              },
            },
          },
          count6h: {
            $size: {
              $filter: {
                input: '$_events',
                as: 'd',
                cond: {
                  $gte: ['$$d', { $dateSubtract: { startDate: '$$NOW', unit: 'hour', amount: 6 } }],
                },
              },
            },
          },
          count24h: {
            $size: {
              $filter: {
                input: '$_events',
                as: 'd',
                cond: {
                  $gte: [
                    '$$d',
                    { $dateSubtract: { startDate: '$$NOW', unit: 'hour', amount: 24 } },
                  ],
                },
              },
            },
          },
          _count7dFromEvents: {
            $size: {
              $filter: {
                input: '$_events',
                as: 'd',
                cond: {
                  $gte: ['$$d', { $dateSubtract: { startDate: '$$NOW', unit: 'day', amount: 7 } }],
                },
              },
            },
          },
        },
      },
      {
        $addFields: {
          count7d: {
            $cond: [
              { $gt: ['$_count7dFromEvents', 0] },
              '$_count7dFromEvents',
              {
                $cond: [
                  {
                    $and: [
                      { $ifNull: ['$_ih.lastAt', false] },
                      {
                        $gte: [
                          '$_ih.lastAt',
                          { $dateSubtract: { startDate: '$$NOW', unit: 'day', amount: 7 } },
                        ],
                      },
                    ],
                  },
                  { $ifNull: ['$_ih.weeklyCount', 0] },
                  0,
                ],
              },
            ],
          },
        },
      },
      {
        $addFields: {
          diversityScore: {
            $switch: {
              branches: [
                { case: { $eq: [{ $size: '$ih' }, 0] }, then: 2 },
                { case: { $gt: ['$count7d', 10] }, then: -1 },
              ],
              default: 0,
            },
          },
          antiCartelPenalty: {
            $switch: {
              branches: [
                { case: { $gte: ['$count1h', 3] }, then: -8 },
                { case: { $gte: ['$count6h', 8] }, then: -5 },
                { case: { $gte: ['$count24h', 15] }, then: -3 },
                { case: { $gt: ['$count7d', 5] }, then: -1 },
              ],
              default: 0,
            },
          },
        },
      },
      // 3) Score finale e ordinamento base
      {
        $lookup: {
          from: 'users',
          let: { authorId: '$author' },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$authorId'] } } },
            { $project: { shadowScore: 1 } },
          ],
          as: 'authorMeta',
        },
      },
      {
        $addFields: {
          _authorMeta: { $arrayElemAt: ['$authorMeta', 0] },
          _authorShadowScore: { $ifNull: ['$_authorMeta.shadowScore', 50] },
        },
      },
      {
        $addFields: {
          _feedPriorityMultiplier: {
            $switch: {
              branches: [
                { case: { $gte: ['$_authorShadowScore', 80] }, then: 1.2 },
                { case: { $gte: ['$_authorShadowScore', 60] }, then: 1.0 },
                { case: { $gte: ['$_authorShadowScore', 40] }, then: 0.7 },
                { case: { $gte: ['$_authorShadowScore', 20] }, then: 0.4 },
              ],
              default: 0.1,
            },
          },
          _aiMultiplier: { $cond: [{ $eq: ['$aiFlag', true] }, 0.3, 1] },
        },
      },
      {
        $addFields: {
          score: {
            $multiply: [
              { $add: ['$engagementScore', '$diversityScore', '$antiCartelPenalty'] },
              '$_feedPriorityMultiplier',
              '$_aiMultiplier',
            ],
          },
        },
      },
      { $sort: { score: -1, createdAt: -1 } },
      // 4) Applica vincoli di cursor per paginazione stabile
      ...(Object.keys(cursorMatch).length > 0 ? [{ $match: cursorMatch }] : []),
      // 5) Limita risultati e riduce payload prima del join
      { $limit: safeLimit + 1 },
      {
        $project: {
          content: 1,
          topic: 1,
          mediaUrl: 1,
          mediaType: 1,
          link: 1,
          title: 1,
          poll: 1,
          likes: 1,
          comments: 1,
          shares: 1,
          integrationSourcePost: 1,
          visionHorizon: 1,
          engagementScore: 1,
          visibility: 1,
          aiLabel: 1,
          aiFlag: 1,
          aiScore: 1,
          diversityScore: 1,
          createdAt: 1,
          author: 1,
          score: 1,
        },
      },
      // 6) Join autore con campi limitati
      {
        $lookup: {
          from: 'users',
          localField: 'author',
          foreignField: '_id',
          as: 'author',
        },
      },
      { $unwind: '$author' },
      {
        $project: {
          content: 1,
          topic: 1,
          mediaUrl: 1,
          mediaType: 1,
          link: 1,
          title: 1,
          poll: 1,
          likes: 1,
          comments: 1,
          shares: 1,
          integrationSourcePost: 1,
          visionHorizon: 1,
          engagementScore: 1,
          visibility: 1,
          aiLabel: 1,
          aiFlag: 1,
          aiScore: 1,
          diversityScore: 1,
          createdAt: 1,
          author: { _id: 1, username: 1, profileImage: 1 },
          score: 1,
        },
      },
    ];

    const posts = await Post.aggregate(pipeline);
    const hasMore = posts.length > safeLimit;
    const data = hasMore ? posts.slice(0, safeLimit) : posts;
    let nextCursorOut = null;
    if (hasMore && data.length > 0) {
      const last = data[data.length - 1];
      const score = typeof last.score === 'number' ? last.score : 0;
      nextCursorOut = `${score}|${new Date(last.createdAt).toISOString()}|${last._id}`;
    }
    return { data, nextCursor: nextCursorOut, hasMore };
  } catch (err) {
    logger.error('buildAntiCartelFeedCursor: pipeline failed', { userId, cursor, limit, err });
    return { data: [], nextCursor: null, hasMore: false };
  }
}

export async function getHybridScore(post, userId) {
  const jsRaw = Number(post?.engagementScore || 0);
  const js = normalizeJsScore(jsRaw);

  const postId = String(post?._id || '').trim();
  const uid = String(userId || '').trim();
  if (!postId || !uid) {
    return { score: js, mix: 'js', jsScore: js, pyScore: null };
  }

  const cacheKey = `score:py:${uid}:${postId}`;
  let py = null;
  try {
    const cached = await cache.get(cacheKey);
    if (cached && typeof cached.score === 'number') {
      py = clamp01(cached.score);
    }
  } catch {}

  if (py == null) {
    try {
      py = await pythonScoreBreaker.fire({ userId: uid, post });
      if (py != null) {
        await cache.set(cacheKey, { score: py }, 300);
      }
    } catch (_e) {
      void _e;
      py = null;
    }
  }

  if (py == null) {
    return { score: js, mix: 'js', jsScore: js, pyScore: null };
  }

  const score = js * 0.6 + py * 0.4;
  return { score, mix: 'hybrid', jsScore: js, pyScore: py };
}
