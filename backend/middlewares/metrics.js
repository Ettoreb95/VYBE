import client from 'prom-client';

// Abilita metriche di default (process_resident_memory_bytes, process_heap_bytes, ecc.)
client.collectDefaultMetrics({ prefix: 'vybe_' });

// --- Counter: richieste HTTP totali ---
export const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Numero totale di richieste HTTP',
  labelNames: ['method', 'route', 'status'],
});

// --- Histogram: durata richieste HTTP ---
export const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Durata delle richieste HTTP in secondi',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
});

// --- Gauge: connessioni WebSocket attive ---
export const wsConnectionsActive = new client.Gauge({
  name: 'websocket_connections_active',
  help: 'Numero di connessioni WebSocket attive',
});

// --- Counter: login falliti (brute-force detection) ---
export const authLoginFailuresTotal = new client.Counter({
  name: 'auth_login_failures_total',
  help: 'Numero totale di tentativi di login falliti',
  labelNames: ['reason'],
});

// --- Counter: token reuse detection ---
export const authTokenReuseTotal = new client.Counter({
  name: 'auth_token_reuse_total',
  help: 'Numero di rilevamenti di refresh token reuse',
});

/**
 * Normalizza i path parametrici per evitare cardinalità elevata.
 * Esempio: /api/posts/abc123 -> /api/posts/:id
 */
function normalizePath(path) {
  return path
    .replace(/\/[0-9a-fA-F]{24}/g, '/:id') // MongoDB ObjectId
    .replace(/\/[0-9]+/g, '/:id') // ID numerici
    .replace(/\/[a-zA-Z0-9_-]{20,}/g, '/:token'); // Token lunghi
}

export function metricsAuth(req, res, next) {
  const token = process.env.METRICS_TOKEN;
  if (!token) return next();
  const provided =
    (typeof req.get === 'function' && req.get('x-metrics-token')) ||
    req.headers?.['x-metrics-token'];
  if (provided === token) return next();
  return res.status(403).json({ success: false, message: 'Forbidden' });
}

/**
 * Middleware Express per raccogliere metriche HTTP.
 * Da montare PRIMA delle route in app.js.
 */
export function metricsMiddleware(req, res, next) {
  const start = Date.now();

  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = normalizePath(req.route?.path || req.path || 'unknown');
    const labels = {
      method: req.method,
      route,
      status: String(res.statusCode),
    };

    httpRequestsTotal.inc(labels);
    httpRequestDurationSeconds.observe(labels, duration);
  });

  next();
}

/**
 * Handler per GET /metrics — espone metriche Prometheus.
 */
export async function metricsHandler(req, res) {
  try {
    res.set('Content-Type', client.register.contentType);
    const metrics = await client.register.metrics();
    res.end(metrics);
  } catch (err) {
    res.status(500).end(err.message);
  }
}

export const register = client.register;
export default client;
