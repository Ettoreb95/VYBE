let client;
try {
  ({ default: client } = await import('prom-client'));
} catch {
  class Registry {
    constructor() {
      this._m = [];
    }
    registerMetric(m) {
      this._m.push(m);
    }
    async metrics() {
      const parts = [];
      for (const m of this._m) {
        const name = m.name || 'metric';
        parts.push(`# ${name}`);
        if (m.__type === 'histogram') {
          parts.push(`${name}_bucket{le="0.1"} 0`);
        }
      }
      return parts.join('\n');
    }
    get contentType() {
      return 'text/plain; version=0.0.4; charset=utf-8';
    }
  }
  class Histogram {
    constructor(opts = {}) {
      this.name = opts.name || 'histogram';
      this.__type = 'histogram';
      if (Array.isArray(opts.registers)) {
        opts.registers.forEach(
          (r) => r && typeof r.registerMetric === 'function' && r.registerMetric(this),
        );
      }
    }
    observe() {}
  }
  class Counter {
    constructor(opts = {}) {
      this.name = opts.name || 'counter';
      if (Array.isArray(opts.registers)) {
        opts.registers.forEach(
          (r) => r && typeof r.registerMetric === 'function' && r.registerMetric(this),
        );
      }
    }
    inc() {}
  }
  class Gauge {
    constructor(opts = {}) {
      this.name = opts.name || 'gauge';
      if (Array.isArray(opts.registers)) {
        opts.registers.forEach(
          (r) => r && typeof r.registerMetric === 'function' && r.registerMetric(this),
        );
      }
    }
    inc() {}
    dec() {}
    set() {}
  }
  client = { Registry, collectDefaultMetrics: () => {}, Histogram, Counter, Gauge };
}

const register = new client.Registry();
client.collectDefaultMetrics({ register });

export const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_ms',
  help: 'Duration of HTTP requests in ms',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [10, 50, 100, 200, 500, 1000, 2000],
  registers: [register],
});

export const httpRequestTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

export const httpRequestTotalCompat = new client.Counter({
  name: 'http_request_total',
  help: 'Total number of HTTP requests (compat alias)',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

export const activeWebSocketConnections = new client.Gauge({
  name: 'websocket_connections_active',
  help: 'Number of active WebSocket connections',
  registers: [register],
});

export const bullmqJobsTotal = new client.Counter({
  name: 'bullmq_jobs_total',
  help: 'Total BullMQ jobs processed',
  labelNames: ['queue', 'status'],
  registers: [register],
});

export const cacheHits = new client.Counter({
  name: 'cache_hits_total',
  help: 'Redis cache hits',
  registers: [register],
});

export const cacheMisses = new client.Counter({
  name: 'cache_misses_total',
  help: 'Redis cache misses',
  registers: [register],
});

export const feedCacheHitRate = new client.Gauge({
  name: 'feed_cache_hit_rate',
  help: 'Anti-cartel feed cache hit rate percentage',
  registers: [register],
});

export const feedMlRequestsTotal = new client.Counter({
  name: 'feed_ml_requests_total',
  help: 'Total feed requests evaluated for ML ranking',
  registers: [register],
});

export const feedMlServedTotal = new client.Counter({
  name: 'feed_ml_served_total',
  help: 'Total feed requests served using ML ranking',
  registers: [register],
});

export const feedMlRatio = new client.Gauge({
  name: 'feed_ml_ratio',
  help: 'Percentage of feed requests served using ML ranking',
  registers: [register],
});

export const searchLatencyMs = new client.Histogram({
  name: 'search_latency_ms',
  help: 'Search endpoint latency in ms',
  buckets: [10, 25, 50, 100, 200, 500, 1000, 2000],
  registers: [register],
});

// ---- AI moderation (servizio Python) ----
export const aiModerationLatencyMs = new client.Histogram({
  name: 'ai_moderation_latency_ms',
  help: 'Latenza delle chiamate al servizio AI di moderazione in ms',
  labelNames: ['service', 'mode', 'outcome'],
  buckets: [25, 50, 100, 200, 500, 1000, 2000, 5000],
  registers: [register],
});

export const aiModerationRequestsTotal = new client.Counter({
  name: 'ai_moderation_requests_total',
  help: 'Totale valutazioni di moderazione AI',
  labelNames: ['mode', 'result'],
  registers: [register],
});

export const aiModerationErrorsTotal = new client.Counter({
  name: 'ai_moderation_errors_total',
  help: 'Totale errori del servizio AI di moderazione',
  labelNames: ['service', 'reason'],
  registers: [register],
});

export const aiModerationTimeoutsTotal = new client.Counter({
  name: 'ai_moderation_timeouts_total',
  help: 'Totale timeout del servizio AI di moderazione',
  labelNames: ['service'],
  registers: [register],
});

export const aiModerationBlockedTotal = new client.Counter({
  name: 'ai_moderation_blocked_total',
  help: 'Contenuti bloccati dalla moderazione AI',
  labelNames: ['mode'],
  registers: [register],
});

export const aiModerationReviewTotal = new client.Counter({
  name: 'ai_moderation_review_total',
  help: 'Contenuti inviati in revisione dalla moderazione AI',
  labelNames: ['mode'],
  registers: [register],
});

export const aiModerationCircuitState = new client.Gauge({
  name: 'ai_moderation_circuit_state',
  help: 'Stato del circuit breaker AI (0=closed, 0.5=half-open, 1=open)',
  registers: [register],
});

export { register };
