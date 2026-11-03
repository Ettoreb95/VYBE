import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import meiliClient from '../config/meilisearch.js';
import logger from '../utils/logger.js';
import { execRedis } from '../config/redis.js';
import { hashSha256Lowercase } from '../utils/crypto.js';

export const searchAll = async (req, res) => {
  try {
    const { q, type = 'all', limit = 10, page = 1 } = req.query;

    if (!q || q.trim().length === 0 || q.length > 100) {
      return res.status(400).json({ error: 'Query non valida' });
    }

    const limitNum = Math.min(Math.max(parseInt(limit) || 10, 10), 50);
    const skip = (Math.max(parseInt(page) || 1, 1) - 1) * limitNum;

    let users = [];
    let threads = [];
    let topics = [];
    const total = { users: 0, threads: 0, topics: 0 };
    const normalizedType = type === 'posts' ? 'threads' : type;

    const meiliTimeoutMs = 500;
    const withTimeout = (p, ms) =>
      Promise.race([
        p,
        new Promise((_, reject) => setTimeout(() => reject(new Error('MEILI_TIMEOUT')), ms)),
      ]);

    let usedSource = 'meili';
    try {
      if (!meiliClient || typeof meiliClient.index !== 'function') {
        throw new Error('MEILI_UNAVAILABLE');
      }
      if (normalizedType === 'all' || normalizedType === 'users') {
        const usersRes = await withTimeout(
          meiliClient.index('users').search(q, {
            limit: limitNum,
            offset: skip,
            sort: ['followersCount:desc', 'createdAt:desc'],
          }),
          meiliTimeoutMs,
        );
        // Validate against Mongo privacy/banned before returning
        const userIds = usersRes.hits.map((h) => h.id);
        const userDocs = await User.find({
          _id: { $in: userIds },
          'privacy.indexableBySearch': true,
          isBanned: false,
        }).select('username name profession profileImage _id');
        const usersById = new Map(userDocs.map((u) => [u._id.toString(), u]));
        users = usersRes.hits
          .map((h) => usersById.get(h.id))
          .filter(Boolean)
          .map((u) => ({
            _id: u._id.toString(),
            username: u.username,
            name: u.name,
            profession: u.profession,
            profileImage: u.profileImage,
          }));
        total.users = users.length;
      }
      if (normalizedType === 'all' || normalizedType === 'threads' || normalizedType === 'topics') {
        const postsRes = await withTimeout(
          meiliClient.index('posts').search(q, {
            limit: limitNum,
            offset: skip,
            sort: ['engagementScore:desc', 'createdAt:desc'],
          }),
          meiliTimeoutMs,
        );
        const postIds = postsRes.hits.map((h) => h.id);
        const postsDocs = await Post.find({
          _id: { $in: postIds },
          status: 'published',
          moderationFlag: false,
        })
          .populate('author', 'username name profileImage')
          .select('content title topic createdAt comments engagementScore');
        const postsById = new Map(postsDocs.map((p) => [p._id.toString(), p]));
        threads = postIds.map((id) => postsById.get(id)).filter(Boolean);
        total.threads = threads.length;
        if (normalizedType === 'all' || normalizedType === 'topics') {
          const topicSet = new Set(postsRes.hits.map((h) => h.topic).filter(Boolean));
          const allTopics = Array.from(topicSet);
          const sliced = allTopics.slice(0, limitNum);
          topics = sliced.map((t) => ({ name: t, slug: t.toLowerCase() }));
          total.topics = topics.length;
        }
      }
    } catch (_e) {
      usedSource = 'mongo';
      const mongoLimit = Math.min(limitNum, 30);
      if (normalizedType === 'all' || normalizedType === 'users') {
        const usersDocs = await User.find({
          $text: { $search: q },
          'privacy.indexableBySearch': true,
          isBanned: false,
        })
          .select('username name profession profileImage _id createdAt')
          .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
          .skip(skip)
          .limit(mongoLimit);
        users = usersDocs;
        total.users = users.length;
      }
      if (normalizedType === 'all' || normalizedType === 'threads' || normalizedType === 'topics') {
        const threadsDocs = await Post.find({
          $text: { $search: q },
          status: 'published',
          moderationFlag: false,
        })
          .populate('author', 'username name profileImage')
          .select('content title topic createdAt comments engagementScore')
          .sort({ engagementScore: -1, createdAt: -1 })
          .skip(skip)
          .limit(mongoLimit);
        threads = threadsDocs;
        total.threads = threads.length;
        if (normalizedType === 'all' || normalizedType === 'topics') {
          const agg = await Post.aggregate([
            { $match: { $text: { $search: q }, status: 'published', moderationFlag: false } },
            { $group: { _id: '$topic' } },
            { $sort: { _id: 1 } },
            { $skip: skip },
            { $limit: mongoLimit },
          ]);
          topics = agg.map((t) => ({ name: t._id, slug: t._id.toLowerCase() }));
          total.topics = topics.length;
        }
      }
    }

    logger.info('search.query', { type, q, limit: limitNum, page, source: usedSource });
    {
      // Telemetria non bloccante: attesa limitata, saltata se Redis non è pronto.
      const key = `agg:search:${hashSha256Lowercase(q)}`;
      await execRedis((c) => c.incr(key), { label: 'search.agg.incr' });
      await execRedis((c) => c.expire(key, 300), { label: 'search.agg.expire' });
    }

    res.json({
      users,
      threads,
      topics,
      query: q,
      type,
      total,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
