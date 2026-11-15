import { Router } from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { authLimiter } from '../middlewares/rateLimiter.js';
import { getTopic, joinTopic } from '../controllers/topic.controller.js';

const router = Router();

router.use(isAuth);

router.get('/:topicId', getTopic);
router.post('/:topicId/join', authLimiter, joinTopic);

export default router;
