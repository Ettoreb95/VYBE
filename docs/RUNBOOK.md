# VYBE — Runbook Operativo

## Avvio Stack Completo
```bash
# Dipendenze infrastruttura
docker-compose up -d mongo redis

# Backend
cd backend && NODE_ENV=production node index.js

# Frontend (build + serve)
cd frontend && npm run build
```

## Backup manuale
```bash
npm run backup
```

## Restore (richiede conferma manuale)
```bash
npm run backup:restore
```

## Migrazioni collezioni (già eseguite)
```bash
cd backend && npm run migrate:follows

cd backend && npm run migrate:likes
```
