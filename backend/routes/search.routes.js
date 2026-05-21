import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { searchQueryValidator } from '../middlewares/validators/search.validators.js';
import { validateRequest } from '../middlewares/validators/validateRequest.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import { searchPosts, searchUsers } from '../services/search.service.js';

let searchLatencyMs = null;
try {
  const m = await import('../utils/metrics.js');
  searchLatencyMs = m?.searchLatencyMs || null;
} catch {}

const router = express.Router();

router.get('/', isAuth, searchQueryValidator, validateRequest, async (req, res, next) => {
  const start = Date.now();
  try {
    const q = String(req.query?.q || '').trim();
    const type = String(req.query?.type || 'all').trim();
    const page = parseInt(req.query?.page || '1', 10);
    const limit = parseInt(req.query?.limit || '10', 10);

    if (!q || q.length > 100) {
      return next(new AppError('Query non valida', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const normalizedType = type === 'posts' ? 'threads' : type;

    let users = [];
    let threads = [];
    let topics = [];
    const total = { users: 0, threads: 0, topics: 0 };

    if (normalizedType === 'all' || normalizedType === 'users') {
      const out = await searchUsers(q, { page, limit });
      users = out.results;
      total.users = out.total;
    }

    if (normalizedType === 'all' || normalizedType === 'threads' || normalizedType === 'topics') {
      const out = await searchPosts(q, { page, limit });
      threads = out.results;
      total.threads = out.total;

      if (normalizedType === 'all' || normalizedType === 'topics') {
        const topicSet = new Set(threads.map((t) => t.topic).filter(Boolean));
        topics = Array.from(topicSet)
          .slice(0, limit)
          .map((t) => ({
            name: t,
            slug: String(t).toLowerCase(),
            _highlight: { name: `<mark>${t}</mark>` },
          }));
        total.topics = topics.length;
      }
    }

    return res.json({
      users,
      threads,
      topics,
      posts: threads,
      query: q,
      type,
      total,
    });
  } catch (e) {
    return next(new AppError(e.message, 500, ErrorCodes.INTERNAL_ERROR));
  } finally {
    try {
      if (searchLatencyMs && typeof searchLatencyMs.observe === 'function') {
        searchLatencyMs.observe(Date.now() - start);
      }
    } catch {}
  }
});

export default router;
