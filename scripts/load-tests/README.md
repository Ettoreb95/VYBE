# Load Tests VYBE — k6

## Installazione k6
### macOS
```bash
brew install k6
```
### Linux
```bash
sudo apt install k6
```
### Docker
```bash
docker run --rm -i grafana/k6 run - <script.js
```

## Esecuzione

### Test autenticazione (20 VU, ~2 minuti)
```bash
k6 run scripts/load-tests/auth-load-test.js
```

### Test feed (50 VU, ~3 minuti)
```bash
BASE_URL=https://api.tuodominio.com AUTH_TOKEN=xxx \
k6 run scripts/load-tests/feed-load-test.js
```

### Con output dettagliato
```bash
k6 run --out json=results.json scripts/load-tests/auth-load-test.js
```

## SLA Target
| Endpoint | p50 | p95 | p99 | Error Rate |
|---|---|---|---|---|
| POST /auth/signin | <100ms | <500ms | <1s | <1% |
| GET /posts (feed) | <200ms | <800ms | <2s | <1% |
| GET /health | <50ms | <100ms | <200ms | 0% |

## Interpretare i risultati
- http_req_duration p(95) < soglia → ✅ SLA rispettato
- errors rate > 1% → ❌ investigare i log

