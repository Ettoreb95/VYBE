# VYBE Monitoring Stack — Sprint 26

## Struttura

```
monitoring/
  alerts/
    vybe.rules.yml       ← Alert rules Prometheus (validare con promtool)
  dashboards/
    vybe-api.json        ← Grafana dashboard (importabile via UI o provisioning)
  alertmanager.yml       ← Routing alert → Slack + email
  prometheus.yml         ← Scrape config + rule_files
  README.md
```

## Quick Start

```bash
# 1. Validare le alert rules
promtool check rules monitoring/alerts/vybe.rules.yml

# 2. Avviare lo stack monitoring (da docker-compose.monitoring.yml)
docker compose -f docker-compose.monitoring.yml up -d

# 3. Importare la dashboard Grafana
#    Grafana UI → Dashboards → Import → Upload JSON
#    File: monitoring/dashboards/vybe-api.json
```

## Alert Rules (vybe.rules.yml)

| Alert | Soglia | Severity | Team |
|---|---|---|---|
| HighErrorRate | 5xx > 5% per 2m | critical | backend |
| High4xxRate | 4xx > 20% per 3m | warning | backend |
| AuthFailureSpike | signin 400 > 10/s per 1m | warning | security |
| AccountLockSpike | signin 429 > 5/s per 2m | warning | security |
| UnauthorizedSpike | 401 > 20/s per 2m | warning | security |
| SlowAPI | p95 > 1s per 5m | warning | backend |
| CriticalLatency | p99 > 3s per 3m | critical | backend |
| HighMemoryUsage | RSS > 512MB per 5m | warning | backend |
| MongoDBDown | up == 0 per 1m | critical | infra |
| RedisDown | up == 0 per 1m | critical | infra |
| APIInstanceDown | up == 0 per 30s | critical | infra |

## Dashboard Panels (vybe-api.json)

- **Overview**: 5xx rate, p95 latency, req/s, login failures/s, active alerts
- **Top 10 Routes**: request rate + error rate per route
- **Latenza**: p50 / p95 / p99 nel tempo
- **Auth & Sicurezza**: login failures/min, account lock, 2FA activity
- **WebSocket**: connessioni attive + memoria RSS vs Heap

## Variabili ENV richieste (alertmanager.yml)

```
SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS
SLACK_WEBHOOK_MONITORING
SLACK_WEBHOOK_INCIDENTS
SLACK_WEBHOOK_SECURITY
ALERT_EMAIL_CRITICAL
```

## Metriche richieste nel codice (prom-client)

```js
// backend/middlewares/metrics.js — da aggiungere in Sprint 27
import { Counter, Histogram, Gauge } from 'prom-client';

export const httpRequestTotal = new Counter({
  name: 'http_request_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status'],
});

export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
});

export const wsConnectionsActive = new Gauge({
  name: 'websocket_connections_active',
  help: 'Active WebSocket connections',
});
```
