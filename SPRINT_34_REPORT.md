# Sprint 34 — Python Sidecar Decoupling
**Data:** 2026-03-18  
**Status:** COMPLETATO ✅

## Architettura
- Prima: Backend → HTTP sincrono → Python sidecar
- Dopo:  Backend → BullMQ queue 'python-tasks' → Python worker (asincrono)

## Implementazione
- Queue: backend/queues/pythonQueue.js
- Worker placeholder: backend/workers/pythonWorker.js
- Job types: translate_thread, update_user_language
- Retry: 3 tentativi con backoff esponenziale 2s
- DLQ: job falliti loggati tramite handler `worker.on('failed')`

## Security
- Endpoint HTTP sidecar protetti da INTERNAL_PYTHON_TOKEN
- Variabile aggiunta in backend/.env.example

## File modificati
- backend/queues/pythonQueue.js (nuovo)
- backend/workers/pythonWorker.js (nuovo)
- backend/routes/internalPython.routes.js (token middleware + enqueue)
- backend/index.js (worker startup)
- backend/tests/queues/pythonQueue.test.js (nuovo)
- backend/.env.example (aggiunto INTERNAL_PYTHON_TOKEN)

## Test Results
- Backend: 365/366 passed (1 skipped)
- Frontend: 115/115 passed

## Note
- Worker Python reale: da implementare lato Python come consumer BullMQ
- Pattern attuale: fire-and-forget con logging; callback via webhook in roadmap
- Chiamate sincrone residue: nessuna (rotte mantengono compatibilità 202 Accepted con jobId)

## Prossimo Sprint
Sprint 35 — Likes Migration

