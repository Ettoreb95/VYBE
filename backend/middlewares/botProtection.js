import logger from '../utils/logger.js';
import { hashIp } from '../utils/crypto.js';

const SUSPICIOUS_USER_AGENTS = [
  /curl\//i,
  /wget\//i,
  /python-requests/i,
  /scrapy/i,
  /headlesschrome/i,
  /phantomjs/i,
  /selenium/i,
];

const HONEYPOT_PATHS = [
  '/admin',
  '/wp-admin',
  '/wp-login.php',
  '/.env',
  '/config.php',
  '/phpinfo.php',
  '/.git/config',
  '/etc/passwd',
];

export function botProtection(req, res, next) {
  if (process.env.NODE_ENV !== 'production') {
    return next();
  }
  const ua = req.headers['user-agent'] || '';

  if (HONEYPOT_PATHS.some((p) => req.path.toLowerCase().startsWith(p))) {
    logger.warn('Honeypot triggered', {
      ipHash: hashIp(req.ip),
      path: req.path,
      userAgent: ua,
      correlationId: req.correlationId,
    });
    return res.status(404).json({ error: 'Not Found' });
  }

  const isSuspicious = SUSPICIOUS_USER_AGENTS.some((r) => r.test(ua));
  if (isSuspicious && !req.path.startsWith('/health')) {
    logger.warn('Suspicious user agent blocked', {
      ipHash: hashIp(req.ip),
      userAgent: ua,
      path: req.path,
    });
    return res.status(403).json({ error: 'Forbidden' });
  }

  next();
}
