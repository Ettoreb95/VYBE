import InteractionHistory from '../models/interactionHistory.model.js';
import redisClient from '../config/redis.js';
import logger from '../utils/logger.js';
import { hashSha256Lowercase } from '../utils/crypto.js';
import { updateShadowScore } from './shadowScore.service.js';

const CLUSTER_TTL_SECONDS = 48 * 60 * 60;

function uniqueStrings(values) {
  return Array.from(new Set((values || []).map((v) => String(v)).filter(Boolean)));
}

function buildPairKey(a, b) {
  const x = String(a);
  const y = String(b);
  return x < y ? `${x}:${y}` : `${y}:${x}`;
}

function assignDirectionalCounts(entry, from, to, count) {
  const a = String(from);
  const b = String(to);
  const key = buildPairKey(a, b);
  const [left, right] = key.split(':');
  if (a === left && b === right) entry.ab += count;
  else entry.ba += count;
}

function computeReciprocityRatio(ab, ba) {
  const max = Math.max(ab, ba);
  if (max <= 0) return 0;
  return Math.min(ab, ba) / max;
}

async function redisExists(key) {
  if (typeof redisClient?.exists === 'function') return Number(await redisClient.exists(key)) || 0;
  if (typeof redisClient?.sendCommand === 'function') {
    const res = await redisClient.sendCommand(['EXISTS', key]);
    return Number(res) || 0;
  }
  return 0;
}

async function redisSetEx(key, ttlSeconds, value) {
  if (typeof redisClient?.setEx === 'function') return redisClient.setEx(key, ttlSeconds, value);
  if (typeof redisClient?.sendCommand === 'function') {
    return redisClient.sendCommand(['SET', key, value, 'EX', String(ttlSeconds)]);
  }
}

export async function buildReciprocityMatrix(userIds, windowDays = 7) {
  const ids = uniqueStrings(userIds);
  if (ids.length < 2) return {};

  const windowMs = Math.max(1, Number(windowDays)) * 24 * 60 * 60 * 1000;
  const cutoff = new Date(Date.now() - windowMs);

  const docs = await InteractionHistory.find({
    userId: { $in: ids },
    targetUserId: { $in: ids },
    lastAt: { $gte: cutoff },
  })
    .select('userId targetUserId events weeklyCount lastAt')
    .lean();

  const matrix = {};

  for (const doc of docs || []) {
    const from = String(doc?.userId || '');
    const to = String(doc?.targetUserId || '');
    if (!from || !to || from === to) continue;

    const key = buildPairKey(from, to);
    if (!matrix[key]) matrix[key] = { ab: 0, ba: 0, reciprocityRatio: 0 };

    let count;
    const events = Array.isArray(doc?.events) ? doc.events : [];
    if (events.length > 0) {
      const cutoffMs = cutoff.getTime();
      count = events.filter((d) => {
        const t = new Date(d).getTime();
        return Number.isFinite(t) && t >= cutoffMs;
      }).length;
    } else {
      count = Number(doc?.weeklyCount) || 0;
    }

    assignDirectionalCounts(matrix[key], from, to, count);
  }

  for (const k of Object.keys(matrix)) {
    const ab = Number(matrix[k]?.ab) || 0;
    const ba = Number(matrix[k]?.ba) || 0;
    matrix[k].reciprocityRatio = computeReciprocityRatio(ab, ba);
  }

  return matrix;
}

function unionFind(nodes) {
  const parent = new Map();
  for (const n of nodes) parent.set(n, n);

  const find = (x) => {
    let p = parent.get(x);
    if (p === x) return x;
    p = find(p);
    parent.set(x, p);
    return p;
  };

  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  return { parent, find, union };
}

export async function detectCartelClusters(
  threshold = 0.7,
  minClusterSize = 3,
  userIds = [],
  windowDays = 7,
) {
  const ids = uniqueStrings(userIds);
  if (ids.length < minClusterSize) return [];

  const matrix = await buildReciprocityMatrix(ids, windowDays);
  const suspiciousEdges = [];
  const suspiciousUsers = new Set();

  for (const [key, value] of Object.entries(matrix)) {
    const ab = Number(value?.ab) || 0;
    const ba = Number(value?.ba) || 0;
    const ratio = Number(value?.reciprocityRatio) || 0;
    if (ab < 5 || ba < 5) continue;
    if (ratio < Number(threshold)) continue;
    const [a, b] = key.split(':');
    suspiciousEdges.push({ a, b, ratio });
    suspiciousUsers.add(a);
    suspiciousUsers.add(b);
  }

  if (suspiciousEdges.length === 0) return [];

  const { find, union } = unionFind(Array.from(suspiciousUsers));
  for (const e of suspiciousEdges) union(e.a, e.b);

  const clustersByRoot = new Map();
  for (const u of suspiciousUsers) {
    const r = find(u);
    const list = clustersByRoot.get(r) || [];
    list.push(u);
    clustersByRoot.set(r, list);
  }

  const out = [];
  for (const users of clustersByRoot.values()) {
    const unique = uniqueStrings(users).sort();
    if (unique.length < minClusterSize) continue;

    const edgeRatios = suspiciousEdges
      .filter((e) => unique.includes(e.a) && unique.includes(e.b))
      .map((e) => e.ratio);
    const avgReciprocity =
      edgeRatios.length > 0 ? edgeRatios.reduce((s, r) => s + r, 0) / edgeRatios.length : 0;

    const riskLevel = avgReciprocity >= 0.85 ? 'high' : 'medium';

    out.push({
      userIds: unique,
      avgReciprocity: Number(avgReciprocity.toFixed(3)),
      riskLevel,
    });
  }

  return out;
}

export async function applyCartelClusterPenalty(cluster) {
  const userIds = uniqueStrings(cluster?.userIds || []).sort();
  if (userIds.length === 0) return null;

  const clusterId = hashSha256Lowercase(userIds.join(','));
  const redisKey = `cartel:cluster:${clusterId}`;
  const already = await redisExists(redisKey);
  if (already) return clusterId;

  const payload = {
    clusterId,
    userIds,
    avgReciprocity: cluster?.avgReciprocity,
    riskLevel: cluster?.riskLevel,
    detectedAt: new Date().toISOString(),
  };

  await redisSetEx(redisKey, CLUSTER_TTL_SECONDS, JSON.stringify(payload));

  logger.warn('[CartelGraphDetector] Cartel cluster detected', payload);

  await Promise.allSettled(userIds.map((userId) => updateShadowScore(userId, 'cartelParticipant')));

  return clusterId;
}
