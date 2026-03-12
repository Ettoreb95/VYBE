import express from 'express';
import { getTrendingHashtags } from '../controllers/trending.controller.js';

const router = express.Router();

router.get('/', getTrendingHashtags);

export default router;
