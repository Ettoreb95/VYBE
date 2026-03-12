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

