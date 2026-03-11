import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { searchAll } from '../controllers/search.controller.js';

const router = express.Router();

router.get('/', isAuth, searchAll);

export default router;
