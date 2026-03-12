import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { getMediaStatus } from '../controllers/media.controllers.js';

const router = express.Router();

router.use(isAuth);
router.get('/status/:jobId', getMediaStatus);

export default router;
