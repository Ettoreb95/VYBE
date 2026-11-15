import logger from '../utils/logger.js';
import { evaluateContent } from '../services/aiModeration.service.js';

const collectImageUrls = (body = {}) => {
  const urls = [];
  if (typeof body.imageUrl === 'string') urls.push(body.imageUrl);
  if (typeof body.mediaUrl === 'string') urls.push(body.mediaUrl);
  if (Array.isArray(body.imageUrls)) {
    urls.push(...body.imageUrls.filter((url) => typeof url === 'string'));
  }
  return urls;
};

/**
 * Middleware di moderazione AI resiliente.
 *
 * Delega a `evaluateContent` la decisione in base a AI_MODERATION_MODE:
 *  - strict   : blocca con 422 se l'AI segnala il contenuto, 503 se l'AI è offline.
 *  - async    : lascia passare e marca `req.aiModeration.defer` per l'accodamento.
 *  - disabled : nessuna azione (warning log una volta sola).
 *
 * Non logga mai il contenuto dell'utente.
 */
export async function aiModeratorMiddleware(req, res, next) {
  const text = req.body?.text || req.body?.content || req.body?.caption || '';
  const imageUrls = collectImageUrls(req.body);

  let verdict;
  try {
    verdict = await evaluateContent({ text, imageUrls }, { userId: req.userId });
  } catch (err) {
    logger.error('[AIModerator] errore imprevisto, fail-safe', { error: err.message });
    return next();
  }

  req.aiModeration = verdict;
  if (!verdict.blocked) return next();

  if (!verdict.available) {
    return res.status(503).json({
      success: false,
      message: 'AI moderation service temporarily unavailable',
      error: 'AI moderation service temporarily unavailable',
      code: 'AI_MODERATION_UNAVAILABLE',
    });
  }

  return res.status(422).json({
    success: false,
    message: 'Content violates community guidelines',
    error: 'Content violates community guidelines',
    code: 'AI_MODERATION_BLOCKED',
  });
}

export default { aiModeratorMiddleware };
