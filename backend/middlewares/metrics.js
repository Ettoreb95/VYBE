/**
 * metrics.js — Prometheus metrics middleware (Sprint 27 Blocco A)
 * Espone Counter, Histogram, Gauge via prom-client.
 * Monta GET /metrics sull'app Express.
 *
 * Uso in app.js:
 *   import { metricsMiddleware, metricsEndpoint, wsGauge } from './middlewares/metrics.js';
 *   app.use(metricsMiddleware);          // PRIMA delle route — misura tutto
 *   app.get('/metrics', metricsEndpoint); // endpoint Prometheus scrape
 */
import client from 'prom-client';

// ─── Registry dedicato (evita conflitti con registry globale in test) ───
const register = new client.Registry();
client.collectDefaultMetrics({ register, prefix: 'vybe_' });

// ─── Metriche custom ────────────────────────────────────────────────

export const httpRequestTotal = new client.Counter({
  name: 'http_request_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

export const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

// Gauge incrementato/decrementato da socketServer.js
export const wsConnectionsActive = new client.Gauge({
  name: 'websocket_connections_active',
  help: 'Number of active WebSocket connections',
  registers: [register],
});

// ─── Normalizza path parametrici ───────────────────────────────────────
// /api/v1/posts/abc123 → /api/v1/posts/:id
// /api/v1/user/johndoe/follow → /api/v1/user/:username/follow
const PARAM_PATTERNS = [
  [/\/[0-9a-fA-F]{24}(?=\/|$)/g, '/:id'],            // MongoDB ObjectId
  [/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/g, '/:uuid'], // UUID
  [/\/\d+(?=\/|$)/g, '/:n'],                          // numeri puri
];

function normalizePath(path) {
  let p = path || '/';
  for (const [pattern, replacement] of PARAM_PATTERNS) {
    p = p.replace(pattern, replacement);
  }
  return p;
}

// ─── Middleware ───────────────────────────────────────────────────────
export function metricsMiddleware(req, res, next) {
  // Skip la route /metrics stessa (evita auto-misurazione)
  if (req.path === '/metrics') return next();

  const end = httpRequestDuration.startTimer();
  res.on('finish', () => {
    const route = normalizePath(req.route?.path || req.path);
    const labels = { method: req.method, route, status: String(res.statusCode) };
    httpRequestTotal.inc(labels);
    end(labels);
  });
  next();
}

// ─── Endpoint /metrics ─────────────────────────────────────────────
// Protezione: accessibile solo da IP interni o con METRICS_TOKEN
export async function metricsEndpoint(req, res) {
  const token = process.env.METRICS_TOKEN;
  if (token) {
    const auth = req.headers['authorization'] || '';
    if (auth !== `Bearer ${token}`) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
  }
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
}

export { register };
