import express from 'express';
import rateLimit from 'express-rate-limit';
import { isAuth } from '../middlewares/isAuth.js';
import {
  createE2eeConversation,
  deleteE2eeMessage,
  getE2eeMessages,
  getE2eePrekeyBundle,
  sendE2eeMessage,
} from '../controllers/e2eeMessage.controllers.js';

const router = express.Router();

const rateLimitDisabled =
  process.env.NODE_ENV !== 'production' &&
  String(process.env.DISABLE_RATE_LIMIT || '').toLowerCase() === 'true';

function buildLimiter(windowMs, limit) {
  if (rateLimitDisabled) {
    return (_req, _res, next) => next();
  }

  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Troppe richieste. Riprova piu tardi.',
      code: 'TOO_MANY_REQUESTS',
    },
  });
}

const conversationWriteLimiter = buildLimiter(60 * 60 * 1000, 20);
const bundleReadLimiter = buildLimiter(60 * 1000, 60);
const messageWriteLimiter = buildLimiter(60 * 1000, 120);
const messageReadLimiter = buildLimiter(60 * 1000, 120);

router.post(
  '/e2ee/conversations/:userId',
  isAuth,
  conversationWriteLimiter,
  createE2eeConversation,
);
router.get('/e2ee/users/:userId/prekey-bundle', isAuth, bundleReadLimiter, getE2eePrekeyBundle);
router.post(
  '/e2ee/conversations/:conversationId/messages',
  isAuth,
  messageWriteLimiter,
  sendE2eeMessage,
);
router.get(
  '/e2ee/conversations/:conversationId/messages',
  isAuth,
  messageReadLimiter,
  getE2eeMessages,
);
router.delete(
  '/e2ee/conversations/:conversationId/messages/:messageId',
  isAuth,
  messageWriteLimiter,
  deleteE2eeMessage,
);

export default router;
