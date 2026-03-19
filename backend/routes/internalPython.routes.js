import express from 'express';
import crypto from 'crypto';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import { enqueuePythonJob, PYTHON_JOB_TYPES } from '../queues/pythonQueue.js';

const router = express.Router();

const BASE_URL = process.env.PYTHON_SERVICE_URL || 'http://localhost:8000';

const verifyInternalSecret = (req, res, next) => {
  const secret = req.headers['x-internal-secret'];
  const expected = process.env.INTERNAL_PYTHON_SECRET;
  if (!secret || !expected) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }
  const bufA = Buffer.from(String(secret));
  const bufB = Buffer.from(String(expected));
  if (bufA.length !== bufB.length) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }
  const valid = crypto.timingSafeEqual(bufA, bufB);
  if (!valid) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }
  next();
};

router.use(verifyInternalSecret);

const verifyInternalToken = (req, res, next) => {
  const token = req.headers['x-internal-token'];
  if (!token || token !== process.env.INTERNAL_PYTHON_TOKEN) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }
  next();
};

router.use(verifyInternalToken);

router.get('/translate/thread/:threadId', async (req, res, next) => {
  try {
    const { threadId } = req.params;
    const { lang } = req.query;
    const payload = {
      threadId: String(threadId),
      lang: lang ? String(lang) : undefined,
      headers: { acceptLanguage: req.headers['accept-language'] || '' },
    };
    const job = await enqueuePythonJob(PYTHON_JOB_TYPES.TRANSLATE_THREAD, payload);
    // TODO: implementare callback/webhook quando Python completa
    return res
      .status(202)
      .json({ success: true, message: 'Job queued', data: { jobId: job.id } });
  } catch (_err) {
    next(new AppError('Errore interno (proxy python)', 500, ErrorCodes.INTERNAL_ERROR));
  }
});

router.patch('/user/language', async (req, res, next) => {
  try {
    const payload = { ...(req.body || {}) };
    const job = await enqueuePythonJob(PYTHON_JOB_TYPES.UPDATE_USER_LANGUAGE, payload);
    // TODO: implementare callback/webhook quando Python completa
    return res
      .status(202)
      .json({ success: true, message: 'Job queued', data: { jobId: job.id } });
  } catch (_err) {
    next(new AppError('Errore interno (proxy python)', 500, ErrorCodes.INTERNAL_ERROR));
  }
});

export default router;
