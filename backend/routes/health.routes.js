import express from 'express';
import { getHealth, getDbHealth, getDeepHealth } from '../controllers/health.controllers.js';
import { globalLimiter } from '../middlewares/rateLimiter.js';

const router = express.Router();

router.get('/', getHealth);
router.get('/db', getDbHealth);
router.get('/deep', globalLimiter, getDeepHealth);

export default router;
