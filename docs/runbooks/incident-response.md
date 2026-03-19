# Incident Response

## SEV1 — Production Down

### Sintomi
- Health check /health restituisce 5xx o timeout
- Alert Telegram "VYBE CRITICAL"
- Utenti non riescono ad accedere

### Steps
1. Controlla GitHub Actions → ultimo deploy fallito?
   → Rollback: git revert HEAD && git push origin main

2. Controlla container Docker sul VPS:
    ssh user@VPS_IP "docker ps | grep vybe"
    → Se container crashato: docker compose -f /path/docker-compose.yml up -d

3. Controlla logs backend:
    ssh user@VPS_IP "docker logs vybe-backend --tail 100"

4. Controlla MongoDB:
    ssh user@VPS_IP "docker exec vybe-mongo mongosh --eval 'db.adminCommand(\"ping\")'"
    → Se KO: docker compose restart mongodb

5. Controlla Redis:
    ssh user@VPS_IP "docker exec vybe-redis redis-cli ping"
    → Se KO: docker compose restart redis

6. Ultima risorsa — rollback immagine Docker:
    docker pull ghcr.io/ettoreb95/vybe-backend:sha-<LAST_GOOD_SHA>
    docker compose up -d

## SEV2 — Performance Degraded

### Sintomi
- p95 latency > 2s (alert Prometheus/Grafana)
- Error rate > 5%

### Steps
1. Controlla Grafana dashboard → quale endpoint è lento?
2. Controlla Redis: MONITOR → troppe chiamate?
    redis-cli INFO stats | grep instantaneous_ops_per_sec
3. Controlla MongoDB slow queries:
    db.setProfilingLevel(1, { slowms: 100 })
    db.system.profile.find().sort({ ts: -1 }).limit(10)
4. Scala verticalmente se necessario (aumenta RAM container)

## SEV3 — Singolo Servizio KO

### Meilisearch Down
- Search restituisce 503 → normale, backend fa graceful degradation
- Restart: docker compose restart meilisearch
- Re-index: POST /api/v1/admin/search/reindex (se implementato)

### Redis Down
- Cache miss totale → MongoDB sovraccarico
- Restart: docker compose restart redis
- I dati in-memory si perdono (rate limit, session cache) → accettabile

---

## Esempi pratici (V1.1)

### Latenza alta sul feed (p95 in aumento)
- Dashboard Grafana: apri “Vybe API” → pannelli “HTTP p95/p99 latency” e “Top slow routes”.
- Individua l’endpoint (es. GET /api/v1/feed). Verifica error rate correlato.
- Logs: filtra per correlationId di una richiesta lenta:
  ssh user@VPS_IP "docker logs vybe-backend | grep 'correlationId' | grep '/api/v1/feed'"
- Database: controlla slow queries (MongoDB profile) per quelle richieste.
- Code: verifica backlog “mediaUploadQueue” o altre code che possano impattare IO:
  - Dashboard “Queue Depth/Throughput” su Grafana
  - Metriche Prometheus: bullmq_jobs_total{queue=...,status="failed|completed"}
- Azioni:
  - Rollout di ottimizzazioni dietro feature flag se disponibili.
  - Aumenta risorse del container backend temporaneamente.
  - Apri ticket con dettagli (route, p95, timeframe, correlationId).

### Errori 5xx aumentati
- Dashboard Grafana: pannello “HTTP 5xx rate”.
- Logs: cerca stack trace recenti con correlationId:
  ssh user@VPS_IP "docker logs vybe-backend --tail 500 | grep '\\[ERROR\\]'"
- Tracing: se OTEL attivo, controlla il backend di tracing e cerca trace per route o correlationId.
- Azioni:
  - Identifica release recente da GitHub Actions (workflow deploy).
  - Se regressione confermata, eseguire rollback (vedi sezione deploy/rollback).
  - Mitigazione: feature flag OFF per funzioni instabili.

### Code bloccate o in backlog
- Dashboard: “Queue Depth/Latency per queue” su “Vybe API”.
- Prometheus:
  - bullmq_jobs_total per spike di “failed”
  - http_request_duration_seconds per endpoint dei producer
- Redis:
  ssh user@VPS_IP "docker exec vybe-redis redis-cli ping"
  Verifica connessioni e memoria: redis-cli INFO memory
- Azioni:
  - Riavvia solo il worker interessato (non tutto il backend).
  - Aumenta concurrency dei worker se sostenibile.
  - Isola job tossici in DLQ se retry infiniti.

## Strumenti e collegamenti
- Grafana:
  - Dashboard API: monitoring/dashboards/vybe-api.json (importata nel Grafana di produzione)
- Prometheus/Alert:
  - Regole: monitoring/alerts/vybe.rules.yml
  - Alert tipici: alta latenza, 5xx rate, queue backlog
- Log:
  - Backend: docker logs vybe-backend
  - Usa correlationId stampato da requestLogger per correlare richieste e job

