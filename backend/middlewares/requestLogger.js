import logger from '../utils/logger.js';
import { httpRequestDuration, httpRequestTotal } from '../utils/metrics.js';
import crypto from 'crypto';

export default function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const route = req.route?.path || req.path;
    httpRequestDuration.observe(
      { method: req.method, route, status_code: res.statusCode },
      Date.now() - start,
    );
    httpRequestTotal.inc({ method: req.method, route, status_code: res.statusCode });
    const salt = process.env.LOG_IP_SALT || '';
    const ipHash = crypto.createHash('sha256').update(`${req.ip}${salt}`).digest('hex');
    logger.info('HTTP Request', {
      correlationId: req.correlationId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
      userAgent: req.headers['user-agent'],
      ipHash,
    });
  });
  next();
}

export { requestLogger };
