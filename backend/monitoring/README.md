# VYBE Monitoring Stack

## Stack

- **Prometheus** — scraping metriche + alerting rules
- **Grafana** — dashboard visuale (opzionale, porta 3001)
- **redis_exporter** — espone metriche Redis per Prometheus

## Setup rapido (Docker Compose)

```bash
# Dalla root del progetto
docker compose -f docker-compose.monitoring.yml up -d
```

## Alert configurati

| Alert                     | Condizione                    | Severity |
| ------------------------- | ----------------------------- | -------- |
| HighErrorRate             | HTTP 5xx > 5% per 2min        | critical |
| HighLatencyP95            | p95 > 800ms per 5min          | warning  |
| HighLoginFailureRate      | > 10 login falliti/s per 1min | warning  |
| RedisDown                 | Redis irraggiungibile > 1min  | critical |
| MeilisearchDown           | Meili irraggiungibile > 2min  | warning  |
| RefreshTokenReuseDetected | Reuse token > 0 in 5min       | critical |

## Metriche custom backend (prom-client)

Aggiungere nel bootstrap `app.js`:

```js
import { register, Counter } from 'prom-client';
import collectDefaultMetrics from 'prom-client';

collectDefaultMetrics();

export const loginFailuresCounter = new Counter({
  name: 'auth_login_failures_total',
  help: 'Total failed login attempts',
  labelNames: ['reason'],
});

export const tokenReuseCounter = new Counter({
  name: 'auth_token_reuse_total',
  help: 'Refresh token reuse detection events',
});

// Route metriche (da aggiungere in app.js PRIMA dei middleware auth)
// app.get('/metrics', async (req, res) => {
//   res.set('Content-Type', register.contentType);
//   res.end(await register.metrics());
// });
```

## Grafana Dashboard

Importa il dashboard ID `1860` (Node Exporter Full) come base,
poi aggiungi panel custom per `auth_login_failures_total` e `auth_token_reuse_total`.
