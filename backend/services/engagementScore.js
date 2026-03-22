import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import UserThreadStatus from '../models/userThreadStatus.model.js';
import {
  getCachedFeed,
  setCachedFeed,
  getCachedAntiCartelFeed,
  setCachedAntiCartelFeed,
} from './feedCache.service.js';
import logger from '../utils/logger.js';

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

  // Same-pair penalty if >5 interactions within current week (approx 7 days)
  const entry =
    actor?.interactionHistory?.find(
      (e) => e.targetUserId?.toString() === targetUserId.toString(),
    ) || null;
  const last7 =
    entry && entry.lastAt
      ? (Date.now() - new Date(entry.lastAt).getTime()) / (1000 * 60 * 60 * 24) <= 7
      : false;
  const pairCount = entry?.weeklyCount || 0;
  if (last7 && pairCount > 5) {
    multiplier *= 0.2; // -0.8 penalty factor
  }

  return base * multiplier;
}

export async function resetWeeklyInteractionCounts(userId) {
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  try {
    await User.updateOne(
      { _id: userId },
      { $set: { 'interactionHistory.$[elem].weeklyCount': 0 } },
      { arrayFilters: [{ 'elem.lastAt': { $lt: cutoff } }] },
    );
  } catch (err) {
    logger.error('resetWeeklyInteractionCounts: DB update failed', { userId, err });
  }
}

export async function updateInteractionHistory(actorId, targetUserId) {
  const now = new Date();
  try {
    await resetWeeklyInteractionCounts(actorId);
  } catch (err) {
    logger.error('updateInteractionHistory: weekly reset failed', { actorId, err });
  }
  // Remove stale interaction entries (lastAt > 30d)
  try {
    await User.updateOne(
      { _id: actorId },
      {
        $pull: {
          interactionHistory: { lastAt: { $lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } },
        },
      },
    );
  } catch (err) {
    logger.error('updateInteractionHistory: stale pull failed', { actorId, err });
  }

  let res = null;
  try {
    res = await User.findOneAndUpdate(
      { _id: actorId, 'interactionHistory.targetUserId': targetUserId },
      {
        $inc: { 'interactionHistory.$.count': 1, 'interactionHistory.$.weeklyCount': 1 },
        $set: { 'interactionHistory.$.lastAt': now },
      },
      { new: true },
    );
  } catch (err) {
    logger.error('updateInteractionHistory: findOneAndUpdate failed', {
      actorId,
      targetUserId,
      err,
    });
  }

  if (!res) {
    try {
      await User.findByIdAndUpdate(
        actorId,
        {
          $push: {
            interactionHistory: {
              targetUserId,
              count: 1,
              weeklyCount: 1,
              lastAt: now,
            },
          },
        },
        { new: true },
      );
    } catch (err) {
      logger.error('updateInteractionHistory: insert failed', { actorId, targetUserId, err });
    }
  }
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

    const user = await User.findById(userId).lean();
    const history = user?.interactionHistory || [];
    const now = Date.now();
    const seenAuthors = new Set(
      history.filter((e) => !!e.targetUserId).map((e) => e.targetUserId.toString()),
    );
    const heavyAuthors = new Set(
      history
        .filter(
          (e) =>
            !!e.targetUserId &&
            e.weeklyCount > 10 &&
            e.lastAt &&
            now - new Date(e.lastAt).getTime() <= 7 * 24 * 60 * 60 * 1000,
        )
        .map((e) => e.targetUserId.toString()),
    );
    const frequentAuthors = new Set(
      history
        .filter(
          (e) =>
            !!e.targetUserId &&
            e.weeklyCount > 5 &&
            e.lastAt &&
            now - new Date(e.lastAt).getTime() <= 7 * 24 * 60 * 60 * 1000,
        )
        .map((e) => e.targetUserId.toString()),
    );

    const seenArr = Array.from(seenAuthors);
    const heavyArr = Array.from(heavyAuthors);
    const frequentArr = Array.from(frequentAuthors);

    const pipeline = [
      { $match: { $and: [visibilityCondition, { status: 'published' }] } },
      {
        $addFields: {
          diversityScore: {
            $switch: {
              branches: [
                { case: { $not: [{ $in: ['$author', seenArr] }] }, then: 2 },
                { case: { $in: ['$author', heavyArr] }, then: -1 },
              ],
              default: 0,
            },
          },
          antiCartelPenalty: { $cond: [{ $in: ['$author', frequentArr] }, -1, 0] },
        },
      },
      {
        $addFields: {
          score: { $add: ['$engagementScore', '$diversityScore', '$antiCartelPenalty'] },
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
          aiLabel: 1,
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

    // Calcolo insiemi autori visti/assidui
    const user = await User.findById(userId).lean();
    const history = user?.interactionHistory || [];
    const now = Date.now();
    const seenAuthors = new Set(
      history.filter((e) => !!e.targetUserId).map((e) => e.targetUserId.toString()),
    );
    const heavyAuthors = new Set(
      history
        .filter(
          (e) =>
            !!e.targetUserId &&
            e.weeklyCount > 10 &&
            e.lastAt &&
            now - new Date(e.lastAt).getTime() <= 7 * 24 * 60 * 60 * 1000,
        )
        .map((e) => e.targetUserId.toString()),
    );
    const frequentAuthors = new Set(
      history
        .filter(
          (e) =>
            !!e.targetUserId &&
            e.weeklyCount > 5 &&
            e.lastAt &&
            now - new Date(e.lastAt).getTime() <= 7 * 24 * 60 * 60 * 1000,
        )
        .map((e) => e.targetUserId.toString()),
    );
    const seenArr = Array.from(seenAuthors);
    const heavyArr = Array.from(heavyAuthors);
    const frequentArr = Array.from(frequentAuthors);

    const pipeline = [
      // 1) Filtra visibilità e stato published
      { $match: { $and: [visibilityCondition, { status: 'published' }] } },
      // 2) Calcola punteggi anti-cartello (coerente con versione paginata)
      {
        $addFields: {
          diversityScore: {
            $switch: {
              branches: [
                { case: { $not: [{ $in: ['$author', seenArr] }] }, then: 2 },
                { case: { $in: ['$author', heavyArr] }, then: -1 },
              ],
              default: 0,
            },
          },
          antiCartelPenalty: { $cond: [{ $in: ['$author', frequentArr] }, -1, 0] },
        },
      },
      // 3) Score finale e ordinamento base
      {
        $addFields: {
          score: { $add: ['$engagementScore', '$diversityScore', '$antiCartelPenalty'] },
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
          engagementScore: 1,
          aiLabel: 1,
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
          engagementScore: 1,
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
