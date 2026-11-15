/**
 * shadowScore.service.js
 * Shadow Quality Score per VYBE
 *
 * Ogni utente accumula un punteggio di qualita' interno (invisibile all'utente).
 * Chi ha score basso vede i propri contenuti de-prioritizzati nel feed altrui
 * senza ricevere alcuna notifica - efficace contro troll persistenti e spammer.
 *
 * Score range: 0 (pessimo) - 100 (ottimo). Default: 50 (neutro).
 *
 * @module shadowScore
 */
import User from '../models/user.model.js';
import Report from '../models/report.model.js';
import Post from '../models/post.model.js';
import redis, { execRedis } from '../config/redis.js';
import logger from '../utils/logger.js';

const CACHE_TTL = 600; // 10 minuti
const DEFAULT_SCORE = 50;

// Pesi per i segnali
const WEIGHTS = {
  reportReceived: -8, // ogni report ricevuto (validato) abbassa lo score
  reportFalsePositive: +3, // report risolto come falso positivo
  postRemovedByMod: -15, // contenuto rimosso dalla moderazione
  accountAge30d: +5, // bonus account > 30 giorni
  accountAge90d: +5, // bonus account > 90 giorni
  hasAvatar: +3, // ha un avatar
  hasBio: +2, // ha una bio
  highEngagement: +5, // post con engagement medio alto (>10 interazioni)
  lowEngagement: -2, // post ignorati dalla community
  cyberbullyingFlag: -20, // flaggato dall'AI per cyberbullismo
  brigadingParticipant: -25, // ha partecipato a un brigading rilevato
  cartelParticipant: -15, // ha partecipato a un cartello rilevato
  aiGeneratedContent: -10, // pubblica contenuti generati con IA (flag automatico)
};

/**
 * Calcola il Shadow Score di un utente basandosi sulla sua storia.
 * Utilizza Redis come cache per evitare ricalcoli frequenti.
 */
export async function computeShadowScore(userId) {
  const cacheKey = `shadowScore:${userId}`;

  // Cache Redis con miss controllato: se non è disponibile (o non è pronto)
  // si ricalcola lo score dalla fonte autorevole, con attesa limitata.
  const cachedRes = await execRedis((c) => c.get(cacheKey), { label: 'shadowScore.get' });
  if (cachedRes.ok && cachedRes.value) return parseInt(cachedRes.value, 10);

  const user = await User.findById(userId).select(
    'createdAt avatar bio shadowScore reportsReceived postsRemovedCount',
  );
  if (!user) return DEFAULT_SCORE;

  // Parti dal punteggio salvato sul DB (o default)
  let score = user.shadowScore ?? DEFAULT_SCORE;

  // Fattore: eta' account
  const ageMs = Date.now() - new Date(user.createdAt).getTime();
  const ageDays = ageMs / 86400000;
  if (ageDays >= 90) score += WEIGHTS.accountAge90d;
  else if (ageDays >= 30) score += WEIGHTS.accountAge30d;

  // Fattore: profilo completo
  if (user.avatar) score += WEIGHTS.hasAvatar;
  if (user.bio && user.bio.length > 10) score += WEIGHTS.hasBio;

  // Fattore: report ricevuti negli ultimi 90 giorni
  const ninetyDaysAgo = new Date(Date.now() - 90 * 86400000);
  const recentReports = await Report.countDocuments({
    targetUserId: userId,
    status: 'resolved_valid',
    createdAt: { $gte: ninetyDaysAgo },
  });
  score += recentReports * WEIGHTS.reportReceived;

  // Fattore: contenuti rimossi dalla moderazione
  if (user.postsRemovedCount > 0) {
    score += Math.min(user.postsRemovedCount, 5) * WEIGHTS.postRemovedByMod;
  }

  // Fattore: qualita' media dei post (engagement)
  const recentPosts = await Post.find({
    author: userId,
    createdAt: { $gte: ninetyDaysAgo },
  }).select('likesCount commentsCount sharesCount');

  if (recentPosts.length > 0) {
    const avgEngagement =
      recentPosts.reduce((sum, p) => sum + (p.likesCount || 0) + (p.commentsCount || 0), 0) /
      recentPosts.length;
    if (avgEngagement >= 10) score += WEIGHTS.highEngagement;
    else if (avgEngagement < 1) score += WEIGHTS.lowEngagement;
  }

  // Clamp tra 0 e 100
  score = Math.max(0, Math.min(100, Math.round(score)));

  // Salva in cache Redis con fail-open
  try {
    await redis.setex(cacheKey, CACHE_TTL, score.toString());
  } catch (_e) {
    logger.warn('[ShadowScore] Redis cache miss (write), score non cachato', { userId });
  }

  return score;
}

/**
 * Aggiorna il Shadow Score in modo incrementale (piu' efficiente di un ricalcolo completo).
 * Usato da altri servizi per applicare penalita'/bonus in tempo reale.
 */
export async function updateShadowScore(userId, delta, reason) {
  let deltaValue = delta;
  let reasonValue = reason;
  if (typeof delta === 'string' && delta in WEIGHTS) {
    deltaValue = WEIGHTS[delta];
    reasonValue = reasonValue || delta;
  }

  const current = await computeShadowScore(userId);
  const newScore = Math.max(0, Math.min(100, current + Number(deltaValue)));
  await User.findByIdAndUpdate(userId, { shadowScore: newScore });
  // Invalida cache
  try {
    await redis.del(`shadowScore:${userId}`);
  } catch (_e) {
    logger.warn('[ShadowScore] Impossibile invalidare cache Redis', { userId });
  }
  logger.info(
    `[ShadowScore] User ${userId}: ${current} -> ${newScore} (${reasonValue}, delta: ${deltaValue})`,
  );
  return newScore;
}

/**
 * Applica una penalita' di cyberbullismo (chiamata dal Python AI service).
 */
export async function applyCyberbullyingPenalty(userId) {
  return updateShadowScore(userId, WEIGHTS.cyberbullyingFlag, 'cyberbullying_ai_detection');
}

/**
 * Applica una penalita' di partecipazione a brigading.
 */
export async function applyBrigadingPenalty(userId) {
  return updateShadowScore(userId, WEIGHTS.brigadingParticipant, 'brigading_participation');
}

/**
 * Applica una penalita' di partecipazione a cartello.
 */
export async function applyCartelPenalty(userId) {
  return updateShadowScore(userId, WEIGHTS.cartelParticipant, 'cartel_participation');
}

/**
 * Restituisce la priorita' del feed per un contenuto basata sul shadow score dell'autore.
 * Utilizzato dal feed algorithm per de-prioritizzare contenuti di utenti a basso score.
 *
 * @param {number} authorScore - Shadow score dell'autore (0-100)
 * @returns {number} - Moltiplicatore da applicare all'engagement score (0.1 - 1.2)
 */
export function getFeedPriorityMultiplier(authorScore) {
  if (authorScore >= 80) return 1.2; // boost: utente di alta qualita'
  if (authorScore >= 60) return 1.0; // neutro
  if (authorScore >= 40) return 0.7; // leggera penalita'
  if (authorScore >= 20) return 0.4; // forte penalita'
  return 0.1; // quasi invisibile (troll conclamato)
}

/**
 * Middleware: inietta il shadow score dell'utente autenticato nella request.
 * Usato dal feed service per applicare il moltiplicatore.
 */
export async function injectShadowScore(req, res, next) {
  try {
    if (req.userId) {
      req.shadowScore = await computeShadowScore(req.userId);
      req.feedMultiplier = getFeedPriorityMultiplier(req.shadowScore);
    }
    return next();
  } catch (err) {
    logger.error('[ShadowScore] Errore middleware:', err);
    return next();
  }
}

export default {
  computeShadowScore,
  updateShadowScore,
  applyCyberbullyingPenalty,
  applyBrigadingPenalty,
  applyCartelPenalty,
  getFeedPriorityMultiplier,
  injectShadowScore,
  WEIGHTS,
};
