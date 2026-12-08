import logger from '../utils/logger.js';
import { context, trace } from '@opentelemetry/api';
import { httpRequestDuration, httpRequestTotal, httpRequestTotalCompat } from '../utils/metrics.js';
import { hashIp } from '../utils/crypto.js';

export default function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const route = req.route?.path || req.path;
    httpRequestDuration.observe(
      { method: req.method, route, status_code: res.statusCode },
      Date.now() - start,
    );
    httpRequestTotal.inc({ method: req.method, route, status_code: res.statusCode });
    httpRequestTotalCompat.inc({ method: req.method, route, status_code: res.statusCode });
    const ipHash = hashIp(req.ip);
    let traceId;
    let spanId;
    try {
      const span = trace.getSpan(context.active());
      const sc = span?.spanContext?.();
      if (sc) {
        traceId = sc.traceId;
        spanId = sc.spanId;
      }
    } catch {}
    logger.info('HTTP Request', {
      correlationId: req.correlationId,
      traceId,
      spanId,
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
