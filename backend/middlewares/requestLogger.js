import logger from '../utils/logger.js';
import { httpRequestDuration, httpRequestTotal } from '../utils/metrics.js';

export function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const route = req.route?.path || req.path;
    httpRequestDuration.observe(
      { method: req.method, route, status_code: res.statusCode },
      Date.now() - start,
    );
    httpRequestTotal.inc({ method: req.method, route, status_code: res.statusCode });
    logger.info('HTTP Request', {
      correlationId: req.correlationId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
      userAgent: req.headers['user-agent'],
      ip: req.ip,
    });
  });
  next();
}
