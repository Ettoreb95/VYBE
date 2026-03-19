# Documentazione — Index (V1.1)

Questo index aiuta nuovi dev e on‑call a trovare rapidamente decisioni chiave, runbook operativi e documenti di riferimento.

## ADR (Architecture Decision Records)
- 001 — Architettura Monolitica Modulare
  - Perché restiamo su un monolite modulare e confini tra domini.
  - Link: [adr/001-monolithic-modular-architecture.md](adr/001-monolithic-modular-architecture.md)
- 002 — Sistema di code: Redis + BullMQ
  - Uso di Redis/BullMQ per job asincroni, retry e metriche.
  - Link: [adr/002-redis-bullmq-queue-system.md](adr/002-redis-bullmq-queue-system.md)
- 003 — Strategia di versionamento API
  - Versioning path‑based, regole anti‑breaking, deprecazioni.
  - Link: [adr/003-api-versioning-strategy.md](adr/003-api-versioning-strategy.md)
- 004 — Strategia di Observability
  - OpenTelemetry, logging con correlationId, Prometheus/Grafana e alert.
  - Link: [adr/004-observability-strategy.md](adr/004-observability-strategy.md)

## Runbook
- Incident Response — chi: SRE, on‑call, dev senior
  - Pattern comuni: latenza alta, 5xx, code bloccate; dashboard e log.
  - Link: [runbooks/incident-response.md](runbooks/incident-response.md)
- Deployment — chi: dev, SRE, on‑call
  - Flussi staging/production, GitHub Actions, rollback Sprint 2A, checklist.
  - Link: [runbooks/deployment.md](runbooks/deployment.md)
- Disaster Recovery — chi: SRE, on‑call
  - Procedure in caso di failure gravi.
  - Link: [runbooks/disaster-recovery.md](runbooks/disaster-recovery.md)
- Pre‑Launch Checklist — chi: dev, QA
  - Verifiche prima di rilasci importanti.
  - Link: [runbooks/pre-launch-checklist.md](runbooks/pre-launch-checklist.md)

## Entry points
- ARCHITECTURE.md — panoramica architetturale: [../ARCHITECTURE.md](../ARCHITECTURE.md)
- SECURITY.md — policy di sicurezza e checklist: [../SECURITY.md](../SECURITY.md)
- PERFORMANCE.md — linee guida performance: [../PERFORMANCE.md](../PERFORMANCE.md)

## Come usare questo index
- Nuovi sviluppatori: leggere gli ADR per capire le scelte strutturali; seguire il runbook Deployment per rilasci.
- On‑call: partire dal runbook Incident Response; usare dashboard/alert per diagnosi rapida e correlare con i log tramite `correlationId`.
