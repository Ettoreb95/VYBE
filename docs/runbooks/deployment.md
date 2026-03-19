# Deployment Runbook (V1.1)

Obiettivo: eseguire deploy e rollback in modo sicuro e ripetibile, sfruttando GitHub Actions e le integrazioni esistenti.

## Flussi supportati
- Branch `develop` → Staging (immagini `:staging`, health‑check automatico).
- Branch `main` → Production (immagini `:latest` + tag `sha-<commit>`, health‑check e rollback automatico).

## Pre‑deploy checklist
1. Lint e test locali:
   - backend: `cd backend && npm ci && npm run lint && npm test`
   - frontend: `cd frontend && npm ci && npm run lint && npm test`
2. Coverage accettabile (target di team).
3. Migrazioni DB:
   - Verificare se ci sono migrazioni o script da eseguire; preparare istruzioni idempotenti.
4. Feature flags:
   - Nuove feature dietro flag; default OFF in produzione.
5. OpenAPI:
   - Aggiornare `swagger.yaml` se cambiano contratti.

## Uso con GitHub Actions

### Forzare un deploy da workflow
- Re‑run: dalla pagina “Actions” seleziona l’ultima esecuzione del workflow “Deploy” e usa “Re‑run all jobs”.
- Push vuoto: crea un commit no‑op sul branch target:
  ```bash
  git commit --allow-empty -m "chore: trigger deploy"
  git push origin main   # o develop
  ```
- Nota: se serve manual trigger “on demand”, aprire PR per aggiungere `workflow_dispatch:` a `.github/workflows/deploy.yml`.

### Cosa fa il workflow
- Build & push immagini Backend/Frontend su GHCR con tag `staging/latest` e `sha-<commit>`.
- Deploy via SSH su VPS (Compose file da secrets) + health‑check.
- Notifiche su Slack al termine.

## Rollback (Sprint 2A)

### Rollback automatico su Production
- Se l’health‑check post‑deploy fallisce:
  - Il job `deploy-production` esegue `git revert HEAD` e push su `main`.
  - I job `rollback-railway-production` / `rollback-vercel-production` partono se il deploy fallisce.

### Rollback manuale
- Revert della release:
  ```bash
  git revert <SHA_release>
  git push origin main
  ```
- Railway (backend) o Vercel (frontend):
  - Eseguire i job dedicati “Rollback …” in Actions, oppure lanciare:
    - `npx -y @railway/cli@latest rollback`
    - `npx -y vercel@latest rollback production --yes`
- Rollback immagine Docker sul VPS (ultima risorsa):
  ```bash
  docker pull ghcr.io/<org>/vybe-backend:sha-<LAST_GOOD_SHA>
  docker compose -f <compose_path> up -d
  ```

## Post‑deploy
1. Verifica Grafana:
   - p95/99 latency, 5xx rate, errori applicativi.
2. Verifica code:
   - Throughput e failure ratio su pannelli “Queue Depth/Throughput”.
3. Log:
   - Controllare errori nei primi 10–15 minuti, usare correlationId.
4. Aggiorna ticket/Changelog:
   - Annotare la versione, feature flag attivate, eventuali rollback.

