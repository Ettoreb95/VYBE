import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import {
  deleteAccountGDPR,
  exportMyData,
  updatePrivacy,
} from '../controllers/privacy.controllers.js';

const router = express.Router();

router.use(isAuth);

// GDPR Right to be forgotten
router.post('/me/delete-account', deleteAccountGDPR);

// Data portability (rate limited in controller)
router.get('/me/export', exportMyData);

// Privacy settings
router.patch('/me/privacy', updatePrivacy);

export default router;
