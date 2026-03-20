/**
 * antiCartello.js
 * Sistema Anti-Cartello / Anti-Brigading per VYBE
 *
 * Rileva e blocca comportamenti coordinati:
 * - Brigading: gruppo di account che reportano/attaccano lo stesso target
 * - Amplificazione artificiale: like/follow coordinati da account nuovi
 * - Sybil attack: creazione massiva di account fake per manipolare
 *
 * @module antiCartello
 */

import Report from '../models/report.model.js';
import User from '../models/user.model.js';
import Like from '../models/like.model.js';
import Follow from '../models/follow.model.js';
import redis from '../config/redis.js';
import logger from '../utils/logger.js';

// Soglie configurabili
const BRIGADING_THRESHOLD = 5;         // N report sullo stesso target in finestra temporale
const BRIGADING_WINDOW_MS = 60 * 60 * 1000;   // 1 ora
const NEW_ACCOUNT_DAYS = 30;           // Account considerato "nuovo" se < 30 giorni
const AMPLIFICATION_THRESHOLD = 10;   // N like/follow coordinati in finestra
const AMPLIFICATION_WINDOW_MS = 15 * 60 * 1000; // 15 minuti
const SYBIL_FOLLOW_RATE = 50;         // Follow/ora soglia Sybil
const CACHE_TTL = 300;                 // 5 minuti cache Redis

/**
 * Calcola il Sybil Score di un account.
 * Score >= 5 = account flaggato come potenziale fake.
 */
export async function calculateSybilScore(userId) {
  const cacheKey = `sybil:${userId}`;
  const cached = await redis.get(cacheKey);
  if (cached) return parseInt(cached, 10);

  const user = await User.findById(userId).select(
    'createdAt avatar followingCount followersCount'
  );
  if (!user) return 0;

  let score = 0;
  const ageHours = (Date.now() - new Date(user.createdAt).getTime()) / 3600000;

  // Fattore 1: account molto giovane
  if (ageHours < 24) score += 3;
  else if (ageHours < 168) score += 1; // < 7 giorni

  // Fattore 2: nessun avatar
  if (!user.avatar) score += 1;

  // Fattore 3: follow rate anomalo
  const recentFollows = await Follow.countDocuments({
    followerId: userId,
    createdAt: { $gte: new Date(Date.now() - 3600000) },
  });
  if (recentFollows > SYBIL_FOLLOW_RATE) score += 4;
  else if (recentFollows > SYBIL_FOLLOW_RATE / 2) score += 2;

  // Fattore 4: ratio following/followers anomalo (bot seguono senza essere seguiti)
  const ratio = user.followingCount / Math.max(user.followersCount, 1);
  if (ratio > 10) score += 2;

  await redis.setex(cacheKey, CACHE_TTL, score.toString());
  return score;
}

/**
 * Rileva brigading su un target (post o utente).
 * Restituisce { isBrigading, reportCount, suspiciousReporters }
 */
export async function detectBrigading(targetId, targetType = 'post') {
  const cacheKey = `brigading:${targetType}:${targetId}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const windowStart = new Date(Date.now() - BRIGADING_WINDOW_MS);
  const thirtyDaysAgo = new Date(Date.now() - NEW_ACCOUNT_DAYS * 86400000);

  const recentReports = await Report.find({
    targetId,
    targetType,
    createdAt: { $gte: windowStart },
  }).populate('reporterId', 'createdAt avatar followingCount followersCount');

  if (recentReports.length < BRIGADING_THRESHOLD) {
    const result = { isBrigading: false, reportCount: recentReports.length, suspiciousReporters: [] };
    await redis.setex(cacheKey, CACHE_TTL, JSON.stringify(result));
    return result;
  }

  // Filtra i reporter sospetti: account nuovi o senza avatar
  const suspiciousReporters = recentReports.filter((r) => {
    const reporter = r.reporterId;
    if (!reporter) return false;
    const isNewAccount = new Date(reporter.createdAt) >= thirtyDaysAgo;
    const hasNoAvatar = !reporter.avatar;
    return isNewAccount || hasNoAvatar;
  });

  const isBrigading = suspiciousReporters.length >= Math.ceil(BRIGADING_THRESHOLD / 2);

  const result = {
    isBrigading,
    reportCount: recentReports.length,
    suspiciousReporters: suspiciousReporters.map((r) => r.reporterId?._id?.toString()),
    detectedAt: new Date().toISOString(),
  };

  await redis.setex(cacheKey, CACHE_TTL, JSON.stringify(result));

  if (isBrigading) {
    logger.warn(
      `[AntiCartello] Brigading rilevato su ${targetType}:${targetId} - ` +
        `${recentReports.length} report, ${suspiciousReporters.length} sospetti`
    );
  }

  return result;
}

/**
 * Rileva amplificazione artificiale su un post.
 * Restituisce { isArtificial, likeCount, suspiciousLikers }
 */
export async function detectArtificialAmplification(postId) {
  const cacheKey = `amplification:${postId}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const windowStart = new Date(Date.now() - AMPLIFICATION_WINDOW_MS);
  const thirtyDaysAgo = new Date(Date.now() - NEW_ACCOUNT_DAYS * 86400000);

  const recentLikes = await Like.find({
    postId,
    createdAt: { $gte: windowStart },
  }).populate('userId', 'createdAt avatar followersCount');

  if (recentLikes.length < AMPLIFICATION_THRESHOLD) {
    const result = { isArtificial: false, likeCount: recentLikes.length, suspiciousLikers: [] };
    await redis.setex(cacheKey, CACHE_TTL, JSON.stringify(result));
    return result;
  }

  const suspiciousLikers = recentLikes.filter((l) => {
    const user = l.userId;
    if (!user) return false;
    const isNew = new Date(user.createdAt) >= thirtyDaysAgo;
    const isGhost = user.followersCount < 2;
    return isNew && isGhost;
  });

  const suspiciousRatio = suspiciousLikers.length / recentLikes.length;
  const isArtificial = suspiciousRatio >= 0.6; // 60%+ dei liker sospetti

  const result = {
    isArtificial,
    likeCount: recentLikes.length,
    suspiciousLikers: suspiciousLikers.map((l) => l.userId?._id?.toString()),
    suspiciousRatio: Math.round(suspiciousRatio * 100),
    detectedAt: new Date().toISOString(),
  };

  await redis.setex(cacheKey, CACHE_TTL, JSON.stringify(result));

  if (isArtificial) {
    logger.warn(
      `[AntiCartello] Amplificazione artificiale su post:${postId} - ` +
        `${suspiciousLikers.length}/${recentLikes.length} liker sospetti (${Math.round(suspiciousRatio * 100)}%)`
    );
  }

  return result;
}

/**
 * Middleware Express: controlla brigading prima di processare un report.
 * Aggiunge req.brigadingCheck e req.isSuspectedBrigading alla request.
 * Fail-open: non blocca mai il flusso normale.
 */
export async function antiBrigadingMiddleware(req, res, next) {
  try {
    const { targetId, targetType } = req.body;
    if (!targetId) return next();

    const result = await detectBrigading(targetId, targetType || 'post');
    req.brigadingCheck = result;

    if (result.isBrigading) {
      // Non blocchiamo il report per non rivelare il sistema agli attaccanti
      req.isSuspectedBrigading = true;
    }

    return next();
  } catch (err) {
    logger.error('[AntiCartello] Errore middleware:', err);
    return next();
  }
}

// Alias per compatibilità: alcuni moduli importano antiCartelloMiddleware
export const antiCartelloMiddleware = antiBrigadingMiddleware;

/**
 * Viral Velocity Monitor
 * Alert se un post raggiunge +500% engagement in meno di 15 minuti.
 * Restituisce { isViral, velocityScore, action }
 */
export async function checkViralVelocity(postId, currentLikes) {
  const cacheKey = `viral:baseline:${postId}`;
  const baseline = await redis.get(cacheKey);

  if (!baseline) {
    // Prima misurazione: salva baseline
    await redis.setex(cacheKey, AMPLIFICATION_WINDOW_MS / 1000, currentLikes.toString());
    return { isViral: false, velocityScore: 0, action: 'monitor' };
  }

  const baselineLikes = parseInt(baseline, 10);
  if (baselineLikes === 0) return { isViral: false, velocityScore: 0, action: 'monitor' };

  const velocityScore = ((currentLikes - baselineLikes) / baselineLikes) * 100;

  if (velocityScore > 500) {
    logger.warn(`[AntiCartello] Viral velocity anomala su post:${postId} - +${Math.round(velocityScore)}% in 15min`);
    return { isViral: true, velocityScore: Math.round(velocityScore), action: 'review' };
  }

  return { isViral: false, velocityScore: Math.round(velocityScore), action: 'monitor' };
}

export default {
  calculateSybilScore,
  detectBrigading,
  detectArtificialAmplification,
  antiBrigadingMiddleware,
  antiCartelloMiddleware,
  checkViralVelocity,
};
