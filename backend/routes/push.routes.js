import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import { getVapidPublicKey, subscribe, unsubscribe } from '../services/push.service.js';

const router = express.Router();

router.get('/vapid-public-key', async (_req, res) => {
  const key = getVapidPublicKey();
  return res.status(200).json({
    success: true,
    message: 'OK',
    data: { publicKey: key || null },
  });
});

router.post('/subscribe', isAuth, async (req, res, next) => {
  try {
    const subscription = req.body?.subscription;
    const out = await subscribe(req.userId, subscription, {
      userAgent: req.get('user-agent') || '',
    });
    return res.status(200).json({
      success: true,
      message: 'Subscribed',
      data: out,
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/unsubscribe', isAuth, async (req, res, next) => {
  try {
    const endpoint = String(req.body?.endpoint || '').trim();
    if (!endpoint) {
      return next(new AppError('Endpoint mancante', 400, ErrorCodes.VALIDATION_ERROR));
    }
    const out = await unsubscribe(req.userId, endpoint);
    return res.status(200).json({
      success: true,
      message: 'Unsubscribed',
      data: out,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
