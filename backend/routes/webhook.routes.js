import express from 'express';
import { handleEmailWebhook } from '../services/auth/email.service.js';
import logger from '../utils/logger.js';

const router = express.Router();

router.post('/email', express.json(), async (req, res) => {
  try {
    // Resend invia gli eventi nel body
    // Nota: In produzione andrebbe verificata la firma del webhook se Resend lo supporta
    await handleEmailWebhook(req.body);
    return res.status(200).json({ success: true });
  } catch (err) {
    logger.error('[Webhook] Error handling email webhook:', err.message);
    return res.status(500).json({ success: false });
  }
});

export default router;
