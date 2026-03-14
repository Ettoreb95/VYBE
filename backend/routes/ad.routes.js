import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { trackAdClick } from '../controllers/ad.controllers.js';

const router = express.Router();

router.post('/:id/click', isAuth, trackAdClick);

export default router;
