# PERFORMANCE Baseline

Questo documento riassume la baseline attuale e gli obiettivi di performance.

## Frontend – Bundle Size (baseline)
- Comando: `cd frontend && npm run analyze` (genera `dist/` e `stats.html`)
- Entry chunk principale (`dist/assets/index-*.js`):
  - 169.03 kB (gzip: 50.69 kB)
- Per il dettaglio completo aprire `frontend/stats.html`.

## Backend – Load Test (k6)
Prerequisito: installa k6 a livello di sistema (non come dipendenza npm).
- macOS: `brew install k6`
- Linux (Debian/Ubuntu): vedi README per repository ufficiale.

Script: `backend/scripts/load-test.js`
- Scenario 1: 50 VU, 30s → GET `/api/posts/feed`
- Scenario 2: 20 VU, 30s → POST `/api/auth/signin`
- Scenario 3: 30 connessioni simultanee WebSocket
- Thresholds: p95 < 500ms, error rate < 1%

Esecuzione:
```bash
BASE_URL=http://localhost:5001 \
K6_EMAIL="<email_di_test>" \
K6_PASSWORD="<password_di_test>" \
k6 run backend/scripts/load-test.js
```

## Target SLA (iniziali)
| Endpoint/Operazione      | p50  | p95  | p99  |
|--------------------------|------|------|------|
| POST /api/auth/signin    | 150ms| 500ms| 800ms|
| GET /api/posts/feed      | 200ms| 500ms| 900ms|
| WebSocket handshake      | 150ms| 500ms| 800ms|

Nota: i target potranno essere raffinati dopo i primi test su ambienti realistici.

## Backend Performance SLA
Vedi scripts/load-tests/README.md per istruzioni complete.
Esegui test con: `k6 run scripts/load-tests/auth-load-test.js`
