import express from 'express';
import rateLimit from 'express-rate-limit';
import { isAuth } from '../middlewares/isAuth.js';
import {
  createBackup,
  createDevice,
  getBackup,
  getUserPrekeyBundle,
  listDevices,
  removeBackup,
  revokeDevice,
  rotateDevicePreKeys,
} from '../controllers/e2ee.controllers.js';

const router = express.Router();

const rateLimitDisabled =
  process.env.NODE_ENV !== 'production' &&
  String(process.env.DISABLE_RATE_LIMIT || '').toLowerCase() === 'true';

function buildLimiter(windowMs, limit) {
  if (rateLimitDisabled) {
    return (_req, _res, next) => next();
  }

  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Troppe richieste. Riprova piu tardi.',
      code: 'TOO_MANY_REQUESTS',
    },
  });
}

const devicesWriteLimiter = buildLimiter(60 * 60 * 1000, 5);
const devicesReadLimiter = buildLimiter(60 * 1000, 60);
const prekeysWriteLimiter = buildLimiter(60 * 60 * 1000, 10);
const prekeysReadLimiter = buildLimiter(60 * 1000, 60);
const backupWriteLimiter = buildLimiter(24 * 60 * 60 * 1000, 5);
const backupReadLimiter = buildLimiter(60 * 1000, 30);

router.post('/devices', isAuth, devicesWriteLimiter, createDevice);
router.get('/devices', isAuth, devicesReadLimiter, listDevices);
router.delete('/devices/:deviceId', isAuth, devicesWriteLimiter, revokeDevice);
router.post('/devices/:deviceId/prekeys', isAuth, prekeysWriteLimiter, rotateDevicePreKeys);
router.get('/users/:userId/prekey-bundle', isAuth, prekeysReadLimiter, getUserPrekeyBundle);

router.post('/backup', isAuth, backupWriteLimiter, createBackup);
router.get('/backup', isAuth, backupReadLimiter, getBackup);
router.delete('/backup', isAuth, backupWriteLimiter, removeBackup);

export default router;
