import { Router } from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { checkTokenRevocation } from '../middlewares/checkTokenRevocation.js';
import { isAdmin } from '../middlewares/isAdmin.js';
import { blockIp } from '../middlewares/ipReputation.js';
import redis from '../config/redis.js';
import logger from '../utils/logger.js';
import { getPendingTerms, updateTerm } from '../controllers/moderation.controllers.js';
import { banUser, unbanUser } from '../controllers/admin.controller.js';

const router = Router();

router.use(isAuth, checkTokenRevocation, isAdmin);

router.post('/ip/block', async (req, res) => {
  try {
    const { ip, ttl } = req.body || {};
    if (!ip) {
      return res.status(400).json({ success: false, message: 'ip richiesto' });
    }
    const ttlSeconds = Number(ttl) > 0 ? Number(ttl) : 3600;
    await blockIp(ip, ttlSeconds);
    return res.status(200).json({
      success: true,
      message: 'IP bloccato',
      data: { ip, ttl: ttlSeconds },
    });
  } catch (e) {
    logger.error('Admin block IP error', { error: e.message });
    return res.status(500).json({ success: false, message: 'Errore interno' });
  }
});

router.delete('/ip/unblock', async (req, res) => {
  try {
    const { ip } = req.body || {};
    if (!ip) {
      return res.status(400).json({ success: false, message: 'ip richiesto' });
    }
    await redis.del(`ip:blocked:${ip}`);
    logger.info('IP unblocked', { ip });
    return res.status(200).json({
      success: true,
      message: 'IP sbloccato',
      data: { ip },
    });
  } catch (e) {
    logger.error('Admin unblock IP error', { error: e.message });
    return res.status(500).json({ success: false, message: 'Errore interno' });
  }
});

router.get('/moderation/pending', getPendingTerms);
router.patch('/moderation/terms/:id', updateTerm);
router.post('/users/:id/ban', banUser);
router.post('/users/:id/unban', unbanUser);

export default router;
