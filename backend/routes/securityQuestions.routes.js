import express from 'express';
import {
  getSecurityQuestionsStatus,
  setSecurityQuestions,
  disableSecurityQuestions,
} from '../controllers/securityQuestions.controllers.js';
import { isAuth } from '../middlewares/isAuth.js';

const router = express.Router();

// GET    /api/security-questions         — stato domande sicurezza
router.get('/', isAuth, getSecurityQuestionsStatus);

// POST   /api/security-questions/set     — imposta domande+risposte
router.post('/set', isAuth, setSecurityQuestions);

// POST   /api/security-questions/disable — disabilita domande sicurezza
router.post('/disable', isAuth, disableSecurityQuestions);

export default router;
