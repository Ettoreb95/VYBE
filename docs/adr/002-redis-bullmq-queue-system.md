---
title: "002 — Sistema di code: Redis + BullMQ"
status: "Accettata (V1.0); aggiornata in V1.1"
date: "V1.0: 2025-xx-xx; V1.1: 2026-03-17"
---

# Contesto
- La piattaforma necessita di elaborazioni asincrone: upload media, elaborazioni immagini, calcolo engagement, invio notifiche, traduzioni batch.
- Redis è già parte dell’infrastruttura; BullMQ fornisce API mature e supporto per rate limiting, priorità, retry/backoff.

# Decisione (V1.0)
- Utilizzare Redis come broker e BullMQ per code e worker Node.js.
- Definire code per dominio (es. mediaUploadQueue, engagementQueue) e separare le responsabilità.
- Persistenza e visibilità stato job tramite Redis UI e metriche.

# Conseguenze
- Riduzione latenza percepita dagli utenti su operazioni pesanti.
- Maggiori componenti operativi (monitoraggio code, DLQ) ma con guadagni di UX ed affidabilità.

# Aggiornamento V1.1

## Status aggiornato
- Metriche Prometheus per BullMQ (bullmq_jobs_total con label queue/status) e dashboard Grafana dedicate alla profondità coda, throughput e failure ratio.
- Tracing OpenTelemetry per job critici: propagazione correlationId nel payload quando possibile.
- Policy di retry/backoff riviste: massimo tentativi per categoria di job e DLQ per messaggi tossici.
- Alert su backlog e tempi di attesa eccessivi (regole in monitoring/alerts/vybe.rules.yml).

## Implicazioni per il team
- Inviare nel payload dei job il correlationId quando disponibile per facilitare il debug.
- Strutturare i job idempotenti; validare input e fallire velocemente con errori esplicativi.
- Aggiornare le metriche quando si introducono nuove code; mantenere label stabili.
- Usare priorità e rate limit solo se misurato un beneficio; evitare configurazioni casuali.

## Quando riconsiderare questa decisione
- Necessità di garanzie “exactly-once” o transazionalità dei job non ottenibili con Redis/BullMQ.
- Crescita del throughput che richieda sharding/pipeline più evolute o code dedicate per team.
- Introduzione di linguaggi/stack eterogenei che suggeriscano un broker neutro (es. NATS, Kafka).

