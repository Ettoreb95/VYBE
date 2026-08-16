import express from 'express';
import {
  getDbHealth,
  getDeepHealth,
  getHealth,
  getSocketHealthStatus,
} from '../controllers/health.controllers.js';
import { globalLimiter } from '../middlewares/rateLimiter.js';

const router = express.Router();

router.get('/', getHealth);
router.get('/db', getDbHealth);
router.get('/deep', globalLimiter, getDeepHealth);
router.get('/socket', getSocketHealthStatus);

export default router;
