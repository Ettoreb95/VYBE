# Sprint 36 — Observability & SLO Hardening
**Data:** 2026-03-18
**Status:** COMPLETATO ✅

## SLO Definiti
| Metrica | Target | Alert |
|---------|--------|-------|
| API p99 latency | < 500ms | HighAPILatency |
| Error rate (5xx) | < 1% | HighErrorRate |
| Uptime | > 99.5% | ServiceDown |
| Python queue depth | < 100 | PythonQueueDepth |
| Redis memory | < 80% | RedisMemoryHigh |
| MongoDB conn pool | < 80% | MongoDBConnectionPoolSaturated |

## Alert Prometheus
- File: monitoring/alerts/vybe.rules.yml
- File: backend/monitoring/alerts.rules.yml
- Gruppi: vybe_slo, vybe_infra, vybe_api, vybe_follow_like_consistency

## Health Check Deep
- GET /health/deep: mongodb + redis + pythonQueue
- Rate limited con globalLimiter
- Status: 200 ok / 503 error

## Schema Cleanup
- Like model: index singoli deduplicati ✅
- Follow model: index singoli deduplicati ✅
- Warning Mongoose: 0 ✅

## Test Results
- Backend: 375/378 passed
- Frontend: 115/115 passed

## Maturity
9.4/10 → 9.4/10 (consolidamento infra e observability)

## Prossimo Sprint
Sprint 37 — Load Test & Scale Validation
