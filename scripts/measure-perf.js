import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Conversation from '../backend/models/conversation.model.js';
import Message from '../backend/models/message.model.js';
import Post from '../backend/models/post.model.js';
import Report from '../backend/models/report.model.js';

dotenv.config();

function parseArgs() {
  try {
    const raw = process.argv[2];
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function runExplainUnreadAggregation({ userId, conversationIds }) {
  if (!userId || !Array.isArray(conversationIds) || conversationIds.length === 0) return null;
  const convObjectIds = conversationIds.map((id) => new mongoose.Types.ObjectId(id));
  const pipeline = [
    {
      $match: {
        conversationId: { $in: convObjectIds },
        sender: { $ne: new mongoose.Types.ObjectId(userId) },
        'readBy.user': { $ne: new mongoose.Types.ObjectId(userId) },
        deletedAt: { $exists: false },
      },
    },
    { $group: { _id: '$conversationId', count: { $sum: 1 } } },
  ];
  const res = await Message.aggregate(pipeline).explain('executionStats');
  return { name: 'unreadAggregation', plan: res };
}

async function runExplainPendingReports() {
  const q = Report.find({ status: 'pending' }).sort({ createdAt: -1 }).skip(0).limit(50);
  const res = await q.explain('executionStats');
  return { name: 'pendingReportsPaged', plan: res };
}

async function runExplainLastCommentLookup({ postIds }) {
  if (!Array.isArray(postIds) || postIds.length === 0) return null;
  const ids = postIds.map((id) => new mongoose.Types.ObjectId(id));
  const pipeline = [
    { $match: { _id: { $in: ids } } },
    {
      $lookup: {
        from: 'comments',
        let: { postId: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$post', '$$postId'] }, deletedAt: { $exists: false } } },
          { $sort: { createdAt: -1 } },
          { $limit: 1 },
        ],
        as: 'lastComment',
      },
    },
    { $project: { _id: 1, lastComment: 1 } },
  ];
  const res = await Post.aggregate(pipeline).explain('executionStats');
  return { name: 'lastCommentLookup', plan: res };
}

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI mancante nelle variabili di ambiente');
    process.exit(1);
  }
  await mongoose.connect(uri, { dbName: process.env.MONGO_DB || undefined });
  console.log('[measure-perf] Connesso a MongoDB');

  const args = parseArgs();
  const results = [];

  // unread aggregation (PERF-2)
  if (args.userId && Array.isArray(args.conversationIds)) {
    const r = await runExplainUnreadAggregation({
      userId: args.userId,
      conversationIds: args.conversationIds,
    });
    if (r) results.push(r);
  } else {
    // fallback: pick last 50 conv for a sample user if provided
    if (args.userId) {
      const convs = await Conversation.find({ participants: args.userId })
        .sort({ updatedAt: -1 })
        .limit(50)
        .select('_id')
        .lean();
      const ids = convs.map((c) => c._id.toString());
      if (ids.length) {
        const r = await runExplainUnreadAggregation({ userId: args.userId, conversationIds: ids });
        if (r) results.push(r);
      }
    }
  }

  // last comment lookup (PERF-4)
  if (Array.isArray(args.postIds) && args.postIds.length > 0) {
    const r = await runExplainLastCommentLookup({ postIds: args.postIds });
    if (r) results.push(r);
  }

  // pending reports pagination (PERF-6)
  const rReports = await runExplainPendingReports();
  results.push(rReports);

  console.log(JSON.stringify(results, null, 2));
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

