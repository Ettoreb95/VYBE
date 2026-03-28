import { getThreadVisual } from './threadVisuals';
import { getLevelLabel } from './levelLabels';

export function buildBadgesFromMemberships(memberships) {
  if (!Array.isArray(memberships)) return [];
  return memberships
    .filter((m) => m && typeof m.topic === 'string')
    .map((m) => {
      const { icon: Icon, color, name } = getThreadVisual(m.topic);
      const label = getLevelLabel(m.level ?? 0);
      const threadName = name || String(m.topic);
      const title = `${threadName} — ${label}`;
      return { Icon, color, label, threadName, level: m.level ?? 0, title, topic: m.topic };
    });
}

export function buildBadgesFromInterests(interests) {
  const list = Array.isArray(interests) ? interests : [];
  return list.map((raw) => {
    const topicId = String(raw || '')
      .trim()
      .toLowerCase();
    const { icon: Icon, color, name } = getThreadVisual(topicId);
    const threadName = name || String(raw || topicId);
    const label = getLevelLabel(0);
    const title = `${threadName} — ${label}`;
    return { Icon, color, label, threadName, level: 0, title, topic: topicId };
  });
}

export function buildUserBadges(user) {
  const memberships = user?.topicMemberships || user?.topicBadges || [];
  const fromMemberships = buildBadgesFromMemberships(memberships);
  if (fromMemberships.length > 0) return fromMemberships;
  const interests = user?.interests || user?.affinity?.sharedInterests || [];
  return buildBadgesFromInterests(interests);
}

export function buildBadgesFromPosts(posts) {
  const list = Array.isArray(posts) ? posts : [];
  const set = new Set();
  for (const p of list) {
    const topic = typeof p?.topic === 'string' ? p.topic : null;
    if (topic && topic.trim().length > 0) set.add(topic.trim().toLowerCase());
    const tags = Array.isArray(p?.targetThreads) ? p.targetThreads : [];
    for (const t of tags) {
      if (typeof t === 'string' && t.trim().length > 0) set.add(t.trim().toLowerCase());
    }
  }
  return buildBadgesFromInterests(Array.from(set));
}
