const crypto = require('crypto');
const axios = require('axios');
const redis = require('../config/redis');
const logger = require('../utils/logger');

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

async function analyzeText(text) {
  const cacheKey = `modcache:${hashText(text)}`;
  try {
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (e) {
    logger.warn('Redis miss for content moderation');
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

  try {
    await redis.set(cacheKey, JSON.stringify(result), 'EX', CACHE_TTL);
  } catch (e) {
    logger.warn('Redis set failed for content moderation');
  }

  return result;
}

async function analyzeWithPerspective(text) {
  const requestedAttributes = {};
  ATTRIBUTES.forEach((attr) => (requestedAttributes[attr] = {}));

  const response = await axios.post(
    `https://commentanalyzer.googleapis.com/v1alpha1/comments:analyze?key=${PERSPECTIVE_KEY}`,
    { comment: { text }, languages: ['it', 'en'], requestedAttributes },
    { timeout: 8000 }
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
    { headers: { Authorization: `Bearer ${OPENAI_KEY}` }, timeout: 8000 }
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
async function contentModeratorMiddleware(req, res, next) {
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

module.exports = { analyzeText, contentModeratorMiddleware };
