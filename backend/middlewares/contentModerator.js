import crypto from 'crypto';
import axios from 'axios';
import { execRedis } from '../config/redis.js';
import logger from '../utils/logger.js';

const CACHE_TTL = 1800; // 30 min
const PERSPECTIVE_KEY = process.env.PERSPECTIVE_API_KEY;
const OPENAI_KEY = process.env.OPENAI_API_KEY;

const ATTRIBUTES = [
  'TOXICITY',
  'SEVERE_TOXICITY',
  'IDENTITY_ATTACK',
  'INSULT',
  'THREAT',
  'SEXUALLY_EXPLICIT',
];

const THRESHOLDS = {
  TOXICITY: 0.75,
  SEVERE_TOXICITY: 0.5,
  IDENTITY_ATTACK: 0.6,
  INSULT: 0.8,
  THREAT: 0.6,
  SEXUALLY_EXPLICIT: 0.7,
};

function hashText(text) {
  return crypto.createHash('sha256').update(text.trim().toLowerCase()).digest('hex');
}

export async function analyzeText(text) {
  const cacheKey = `modcache:${hashText(text)}`;
  // La modcache è solo una cache facoltativa: un miss (anche per Redis non
  // disponibile) NON altera la valutazione, che prosegue sulla fonte
  // autorevole. La modalità strict resta invariata.
  const cached = await execRedis((c) => c.get(cacheKey), { label: 'modcache.get' });
  if (cached.ok && cached.value) {
    try {
      return JSON.parse(cached.value);
    } catch {
      logger.warn('modcache: voce corrotta, rivaluto il contenuto');
    }
  }

  let result = null;

  // Try Perspective API first
  if (PERSPECTIVE_KEY) {
    try {
      result = await analyzeWithPerspective(text);
    } catch (err) {
      logger.warn('Perspective API failed, falling back to OpenAI', { err: err.message });
    }
  }

  // Fallback to OpenAI moderation
  if (!result && OPENAI_KEY) {
    try {
      result = await analyzeWithOpenAI(text);
    } catch (err) {
      logger.error('OpenAI moderation failed', { err: err.message });
    }
  }

  if (!result) {
    return { flagged: false, scores: {}, source: 'none', error: 'No moderation service available' };
  }

  // Scrittura best-effort: se fallisce la risposta di moderazione resta valida.
  // Opzioni come oggetto (node-redis v4+): garantisce il TTL sulla voce.
  await execRedis((c) => c.set(cacheKey, JSON.stringify(result), { EX: CACHE_TTL }), {
    label: 'modcache.set',
  });

  return result;
}

async function analyzeWithPerspective(text) {
  const requestedAttributes = {};
  ATTRIBUTES.forEach((attr) => (requestedAttributes[attr] = {}));
  const response = await axios.post(
    `https://commentanalyzer.googleapis.com/v1alpha1/comments:analyze?key=${PERSPECTIVE_KEY}`,
    { comment: { text }, languages: ['it', 'en'], requestedAttributes },
    { timeout: 8000 },
  );
  const scores = {};
  let flagged = false;
  for (const [attr, data] of Object.entries(response.data.attributeScores || {})) {
    const score = data.summaryScore.value;
    scores[attr] = score;
    if (score >= (THRESHOLDS[attr] || 0.75)) flagged = true;
  }
  return { flagged, scores, source: 'perspective' };
}

async function analyzeWithOpenAI(text) {
  const response = await axios.post(
    'https://api.openai.com/v1/moderations',
    { input: text },
    { headers: { Authorization: `Bearer ${OPENAI_KEY}` }, timeout: 8000 },
  );
  const result = response.data.results[0];
  return {
    flagged: result.flagged,
    scores: result.category_scores,
    categories: result.categories,
    source: 'openai',
  };
}

/**
 * Express middleware for automatic content moderation
 * Checks req.body.text or req.body.content
 */
export async function contentModeratorMiddleware(req, res, next) {
  const text = req.body?.text || req.body?.content || req.body?.caption || '';
  if (!text || text.trim().length < 3) return next();
  try {
    const analysis = await analyzeText(text);
    req.contentModeration = analysis;
    if (analysis.flagged) {
      logger.warn('Content flagged by moderator', {
        userId: req.user?.id,
        source: analysis.source,
        scores: analysis.scores,
      });
      return res.status(422).json({
        error: 'Content violates community guidelines',
        code: 'CONTENT_FLAGGED',
        details: analysis.scores,
      });
    }
  } catch (err) {
    logger.error('Content moderation middleware error', { err: err.message });
    // fail-open
  }
  next();
}

export default { analyzeText, contentModeratorMiddleware };
