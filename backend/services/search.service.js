import Post from '../models/post.model.js';
import User from '../models/user.model.js';

function escapeRegExp(s) {
  return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function tokenizeQuery(q) {
  return String(q || '')
    .trim()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, 10);
}

function highlightSnippet(text, terms, { maxLen = 200 } = {}) {
  const raw = String(text || '');
  if (!raw) return '';
  if (!Array.isArray(terms) || terms.length === 0) return raw.slice(0, maxLen);

  const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'ig');
  const first = raw.search(pattern);
  if (first === -1) return raw.slice(0, maxLen);

  const start = Math.max(0, first - Math.floor(maxLen / 3));
  const slice = raw.slice(start, start + maxLen);
  return slice.replace(pattern, '<mark>$1</mark>');
}

export async function searchPosts(query, { page = 1, limit = 10 } = {}) {
  const q = String(query || '').trim();
  const safeLimit = Math.min(Math.max(parseInt(limit) || 10, 1), 50);
  const safePage = Math.max(parseInt(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;
  const terms = tokenizeQuery(q);

  const textFilter = {
    $text: { $search: q },
    status: 'published',
    moderationFlag: false,
  };

  let items;
  let total;

  try {
    [items, total] = await Promise.all([
      Post.find(textFilter, { score: { $meta: 'textScore' } })
        .populate('author', 'username name profileImage')
        .select('content title topic createdAt mediaUrl mediaType engagementScore')
        .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      Post.countDocuments(textFilter),
    ]);
  } catch {
    items = [];
    total = 0;
  }

  // Fallback when text index is unavailable (e.g. test DB without syncIndexes)
  if (items.length === 0) {
    const regex = new RegExp(escapeRegExp(q), 'i');
    const fallbackFilter = {
      status: 'published',
      moderationFlag: false,
      $or: [{ content: regex }, { title: regex }, { topic: regex }],
    };
    [items, total] = await Promise.all([
      Post.find(fallbackFilter)
        .populate('author', 'username name profileImage')
        .select('content title topic createdAt mediaUrl mediaType engagementScore')
        .sort({ engagementScore: -1, createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      Post.countDocuments(fallbackFilter),
    ]);
  }

  const results = items.map((p) => ({
    ...p,
    _highlight: {
      title: highlightSnippet(p.title || '', terms, { maxLen: 120 }),
      content: highlightSnippet(p.content || '', terms, { maxLen: 220 }),
      topic: highlightSnippet(p.topic || '', terms, { maxLen: 80 }),
    },
  }));

  return { results, total, page: safePage, limit: safeLimit };
}

export async function searchUsers(query, { page = 1, limit = 10 } = {}) {
  const q = String(query || '').trim();
  const safeLimit = Math.min(Math.max(parseInt(limit) || 10, 1), 50);
  const safePage = Math.max(parseInt(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;
  const terms = tokenizeQuery(q);

  if (!q) return { results: [], total: 0, page: safePage, limit: safeLimit };

  const baseFilter = { 'privacy.indexableBySearch': true, isBanned: false };
  const textFilter = { ...baseFilter, $text: { $search: q } };

  let items;
  let total;

  try {
    [items, total] = await Promise.all([
      User.find(textFilter, { score: { $meta: 'textScore' } })
        .select('username name profession profileImage _id createdAt')
        .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      User.countDocuments(textFilter),
    ]);
  } catch {
    items = [];
    total = 0;
  }

  if (items.length === 0) {
    const regex = new RegExp(escapeRegExp(q), 'i');
    const fallbackFilter = {
      ...baseFilter,
      $or: [{ username: regex }, { name: regex }, { profession: regex }],
    };
    [items, total] = await Promise.all([
      User.find(fallbackFilter)
        .select('username name profession profileImage _id createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      User.countDocuments(fallbackFilter),
    ]);
  }

  const results = items.map((u) => ({
    ...u,
    _highlight: {
      username: highlightSnippet(u.username || '', terms, { maxLen: 60 }),
      name: highlightSnippet(u.name || '', terms, { maxLen: 80 }),
      profession: highlightSnippet(u.profession || '', terms, { maxLen: 80 }),
    },
  }));

  return { results, total, page: safePage, limit: safeLimit };
}
