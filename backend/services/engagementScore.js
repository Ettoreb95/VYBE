import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import UserThreadStatus from '../models/userThreadStatus.model.js';
import { getCachedFeed, setCachedFeed } from './feedCache.service.js';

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

  const [actor, target] = await Promise.all([
    User.findById(actorId).lean(),
    User.findById(targetUserId).lean(),
  ]);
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

export async function updateInteractionHistory(actorId, targetUserId) {
  const now = new Date();
  // Remove stale interaction entries (lastAt > 30d)
  await User.updateOne(
    { _id: actorId },
    {
      $pull: {
        interactionHistory: { lastAt: { $lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } },
      },
    },
  );

  const res = await User.findOneAndUpdate(
    { _id: actorId, 'interactionHistory.targetUserId': targetUserId },
    {
      $inc: { 'interactionHistory.$.count': 1, 'interactionHistory.$.weeklyCount': 1 },
      $set: { 'interactionHistory.$.lastAt': now },
    },
    { new: true },
  );

  if (!res) {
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
  }
}

export async function buildAntiCartelFeed(userId, page = 1, limit = 20) {
  const safePage = Math.max(parseInt(page) || 1, 1);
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
        score: { $add: ['$engagementScore', '$diversityScore', '$antiCartelPenalty'] },
      },
    },
    { $sort: { score: -1, createdAt: -1 } },
    { $skip: skip },
    { $limit: safeLimit },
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
        diversityBoost: 1,
        createdAt: 1,
        author: { _id: 1, username: 1, profileImage: 1 },
      },
    },
  ];

  const posts = await Post.aggregate(pipeline);
  await setCachedFeed(userId, safePage, posts);
  return posts;
}
