import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { searchAll } from '../controllers/search.controller.js';
import { searchQueryValidator } from '../middlewares/validators/search.validators.js';
import { validateRequest } from '../middlewares/validators/validateRequest.js';

const router = express.Router();

router.get('/', isAuth, searchQueryValidator, validateRequest, searchAll);

export default router;
