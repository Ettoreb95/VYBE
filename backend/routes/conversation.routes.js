import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { initE2E } from '../controllers/keyAgreement.controller.js';

const router = express.Router();

router.post('/:id/init-e2e', isAuth, initE2E);

export default router;
