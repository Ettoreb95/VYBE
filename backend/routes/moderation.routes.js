import { Router } from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { submitReport, submitFalsePositive } from '../controllers/moderation.controllers.js';

const router = Router();

router.post('/report', isAuth, submitReport);
router.post('/false-positive', isAuth, submitFalsePositive);

export default router;

