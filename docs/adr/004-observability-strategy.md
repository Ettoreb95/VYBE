---
title: "004 — Strategia di Observability"
status: "Accettata (V1.1)"
date: "V1.1: 2026-03-17"
---

# Contesto
Garantire visibilità end‑to‑end su richieste, job asincroni e dipendenze (MongoDB, Redis, code) è essenziale per tempi di risposta e MTTR.

# Decisione (V1.1)
- Tracing: OpenTelemetry SDK attivabile via variabile `OTEL_EXPORTER_OTLP_ENDPOINT`. Auto‑instrumentation per HTTP, Express, MongoDB.
- Logging: ogni richiesta emette un log strutturato con `correlationId`, durata e status (middlewares/correlationId.js, requestLogger.js).
- Metrics: Prometheus tramite `prom-client` con esposizione `/metrics` e dashboard Grafana in `monitoring/dashboards`.
- Alerting: regole Prometheus/Alertmanager in `monitoring/alerts` con canali di notifica definiti.

# Implementazione attuale
- Tracing Node: vedi `backend/tracing.js` (resource service_name=vybe-backend, exporter OTLP HTTP).
- Metriche chiave:
  - `http_request_duration_seconds` (histogram) e `http_requests_total` (counter) con label method/route/status.
  - `websocket_connections_active` (gauge).
  - `bullmq_jobs_total` per throughput ed errori delle code.
- Dashboard Grafana: `vybe-api.json` con p95/99 latency, error rate 5xx, depth code e backlog.

# Implicazioni per il team
- Correlazione: propagare `correlationId` nei job BullMQ quando disponibile; includerlo nei log custom.
- Tracing: per operazioni critiche, creare span manuali e annotazioni utili al debug.
- Metriche: aggiungere metriche applicative quando si introducono nuove funzionalità; usare label stabili.
- Runbook: consultare dashboard/alert indicati nei runbook prima di intervenire manualmente.

# Quando riconsiderare questa decisione
- Necessità di sampling/retention più sofisticati o costi ingest ingestibili → valutare backend di tracing alternativo.
- Volume di metriche e cardinalità eccessiva che impatta Prometheus → rivedere label/buckets o passare a storage remoto.
- Introduzione di servizi aggiuntivi con stack non supportati dall’auto‑instrumentation corrente.

