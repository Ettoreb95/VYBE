# VYBE — Deployment & Rollback

Guida operativa per il deploy in produzione di VYBE (Node/Express + React/Vite +
MongoDB + Redis + Socket.IO + servizio Python AI).

Target supportati:

- **Docker Compose** (`docker-compose.prod.yml`) — stack completo self-hosted.
- **Render** (backend) + **Vercel** (frontend) — deploy gestito.

Regola d'oro: **nessun segreto nel repository**. Tutte le credenziali arrivano da
variabili d'ambiente o da un file `.env.production` locale (non versionato).

---

## 1. Prerequisiti

| Componente | Versione minima | Note |
| --- | --- | --- |
| Docker Engine | 24+ | con `docker compose` v2 |
| Node.js | 20+ | solo per tooling locale |
| MongoDB | 7 | container `mongo:7` |
| Redis | 7 | container `redis:7-alpine` |

Il `.env.production` **non** è versionato: è escluso da `.gitignore` e da
`.dockerignore`. Fa fede solo `.env.production.example`.

---

## 2. Configurazione dei segreti

```bash
cp .env.production.example .env.production
```

Genera i segreti (non copiarli mai in chat, ticket o commit):

```bash
# JWT access / refresh
openssl rand -base64 48

# MASTER_ENCRYPTION_KEY — 64 caratteri HEX (32 byte)
openssl rand -hex 32

# LOG_IP_SALT — >= 32 caratteri
openssl rand -base64 48

# INTERNAL_PYTHON_TOKEN (backend <-> sidecar AI) — deve essere IDENTICO sui due servizi
openssl rand -hex 32

# Password MongoDB / Redis
openssl rand -base64 36
```

Variabili **obbligatorie** (bloccano l'avvio se assenti — marcate con `:?` nel compose):

| Variabile | Vincolo |
| --- | --- |
| `MONGO_ROOT_PASSWORD` | password root Mongo |
| `REDIS_PASSWORD` | password Redis |
| `JWT_ACCESS_SECRET` | ≥ 32 caratteri |
| `JWT_REFRESH_SECRET` | ≥ 32 caratteri |
| `MASTER_ENCRYPTION_KEY` | **64 hex** (32 byte) |
| `LOG_IP_SALT` | ≥ 32 caratteri |
| `INTERNAL_PYTHON_TOKEN` | condiviso backend/sidecar |
| `CORS_ORIGIN` / `FRONTEND_URL` / `BACKEND_URL` | URL pubblici reali |

> `backend/utils/envValidator.js` esegue `scripts/validate-env.js` all'avvio: se un
> requisito manca, il processo termina con un messaggio esplicito invece di partire
> in stato inconsistente.

---

## 3. Avvio dello stack (comando singolo)

```bash
npm run prod:build   # build immagini multi-stage
npm run prod:up      # up -d --build
npm run prod:logs    # log aggregati (follow)
npm run prod:down    # stop + rimozione container
```

Equivalenti raw:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

Esposizione porte: **solo** il reverse proxy pubblica sull'host (`HTTP_PORT`,
default `80`). MongoDB, Redis e il servizio AI restano sulla rete interna
(`vybe-internal`, `internal: true`) e non sono raggiungibili dall'esterno.

---

## 4. Verifica post-deploy

```bash
# Liveness: il processo è vivo. Sempre 200 finché il container risponde.
curl -fsS http://localhost:${HTTP_PORT:-80}/healthz

# Readiness: Mongo + Redis + servizio AI raggiungibili. 200 se pronto, 503 altrimenti.
curl -fsS http://localhost:${HTTP_PORT:-80}/readyz
```

Semantica di `/readyz` (endpoint `getReadiness` in
`backend/controllers/health.controllers.js`):

- **200** → `status: "ready"`, tutti i check `ok`.
- **503** → `status: "not_ready"`, con `failing: [...]` e `checks.<servizio>.error`.
  Il body indica **quale** dipendenza è caduta e perché, ad esempio:

  ```json
  {
    "status": "not_ready",
    "failing": ["redis", "aiService"],
    "checks": {
      "mongodb": { "status": "ok", "required": true, "latencyMs": 3 },
      "redis": { "status": "error", "required": true, "error": "Connection is closed." },
      "aiService": { "status": "error", "required": true, "mode": "strict", "reason": "unavailable" }
    }
  }
  ```

- Servizi **opzionali** non configurati riportano `status: "disabled"` e **non**
  fanno fallire la readiness:
  - `redis` → `disabled` se `REDIS_DISABLED=true`;
  - `aiService` → `disabled` se `AI_MODERATION_MODE=disabled`.

Nel compose ogni servizio ha un proprio `healthcheck`; il reverse proxy espone
`/healthz` e `/readyz` senza rate limiting (usati da orchestratori e monitor).

---

## 5. Deploy gestito (Render + Vercel)

1. Backend → Render: crea un Web Service sul repo, build `npm ci` in `backend/`,
   start `node index.js`, porta `5001`. Imposta le env di sezione 2.
2. Frontend → Vercel: root `frontend/`, build `npm run build`, output `dist`.
   Imposta `VITE_API_URL` verso il backend Render.
3. `CORS_ORIGIN`, `FRONTEND_URL`, `BACKEND_URL` devono puntare ai domini reali
   (nessun `localhost`, nessun wildcard `*.onrender.com`).

---

## 6. Rollback

### 6.1 Rollback Render (backend)

1. Dashboard Render → servizio backend → **Deploys**.
2. Individua l'ultimo deploy **Live** funzionante.
3. **⋯ → Redeploy** su quel deploy. Render ricostruisce/riattiva la revisione
   precedente senza toccare il DB.

Via API (equivalente):

```bash
# Elenca i deploy e prendi l'id di quello precedente
curl -s -H "Authorization: Bearer $RENDER_API_KEY" \
  https://api.render.com/v1/services/$SERVICE_ID/deploys | jq '.[].deploy.id' | head

# Rollback al deploy precedente
curl -s -X POST -H "Authorization: Bearer $RENDER_API_KEY" \
  https://api.render.com/v1/services/$SERVICE_ID/rollback \
  -H 'Content-Type: application/json' \
  -d '{"deployId": "'"$PREVIOUS_DEPLOY_ID"'"}'
```

### 6.2 Rollback Vercel (frontend)

```bash
vercel ls                 # elenca i deployment (URL + stato)
vercel promote <url>      # promuove a produzione un deployment precedente
```

In dashboard: **Deployments → seleziona build precedente → ⋯ → Promote to
Production**. Il rollback frontend è istantaneo e atomico.

> Nota: il frontend builda con `VITE_API_URL`; se il rollback del backend cambia
> il contratto API, promuovi anche il deployment frontend corrispondente.

### 6.3 Rollback immagine Docker

Le immagini sono taggate per commit (`sha-<commit>`) e per ambiente (`latest`,
`staging`). Per tornare a una versione precedente:

```bash
# 1. Ferma lo stack corrente senza cancellare i volumi
npm run prod:down

# 2. Punta al tag precedente
export VYBE_IMAGE_TAG=sha-<commit-precedente>   # in .env.production

# 3. Rialza senza rebuild delle immagini (pull dei tag già pubblicati)
docker compose --env-file .env.production -f docker-compose.prod.yml up -d
```

Se usi GHCR:

```bash
docker pull ghcr.io/<owner>/vybe-backend:sha-<commit-precedente>
docker pull ghcr.io/<owner>/vybe-frontend:sha-<commit-precedente>
docker compose --env-file .env.production -f docker-compose.prod.yml up -d
```

I volumi `mongo_data` e `redis_data` non vengono rimossi da `down` (nessun `-v`),
quindi i dati persistono.

### 6.4 Backup e restore MongoDB

**Backup manuale** (con verifica di integrità e restore di prova):

```bash
MONGO_URI="mongodb://<user>:<pass>@<host>:27017/?authSource=admin" \
DB_NAME=vybe \
BACKUP_DIR=/var/backups/vybe/mongodb \
VERIFY_RESTORE=true \
bash scripts/backup/mongodb-backup.sh
```

Lo script: esegue `mongodump` gzip → crea `vybe-backup-<ts>.tar.gz` → verifica
che l'archivio contenga collection (`.bson.gz`) → scrive il checksum `.sha256` →
esegue un **restore di prova** in un DB temporaneo (`vybe_restore_verify`) e
fallisce se il numero di documenti è 0 → applica la rotazione
(`RETENTION_DAYS`, default 7).

**Restore / rollback dati**:

```bash
MONGO_URI="mongodb://<user>:<pass>@<host>:27017/?authSource=admin" \
bash scripts/backup/mongodb-restore.sh \
  /var/backups/vybe/mongodb/vybe-backup-20260101_020000.tar.gz
```

Lo script verifica il checksum `.sha256`, valida l'archivio e ripristina con
`mongorestore --drop --nsFrom=vybe.* --nsTo=<db>.*`.

> **ATTENZIONE**: `--drop` **sostituisce** i dati del DB di destinazione. Esegui il
> restore su un DB alternativo prima di applicarlo in produzione se hai dubbi.

**Backup schedulato**: il workflow `.github/workflows/backup.yml` esegue il backup
ogni giorno alle **02:00 UTC** (cron `0 2 * * *`) su VPS via SSH, con
`VERIFY_RESTORE=true` e `RETENTION_DAYS=14`, e notifica su Telegram. Richiede i
secret `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`.

---

## 7. CI/CD e gating

- `.github/workflows/ci.yml` esegue: **lint** (backend + frontend), install con
  **`npm ci`**, **Jest** (backend), **Vitest** (frontend), **build frontend**,
  **`npm audit`** (informativo, debito residuo documentato), **secret scanning**
  (TruffleHog `--only-verified`), **Docker build** (matrix backend/frontend/python-ai)
  e **`docker compose config`**.
- `.github/workflows/deploy.yml` parte **solo** con `workflow_run` concluso con
  successo: nessun deploy se uno dei check è rosso. `main` → produzione,
  `develop` → staging.
- `.github/workflows/security.yml` esegue semgrep + TruffleHog ogni notte.

---

## 8. Checklist go-live

**Segreti e configurazione**

- [ ] `.env.production` creato e **non** versionato (`git check-ignore .env.production`).
- [ ] Tutti i segreti generati con `openssl` (nessun valore di esempio).
- [ ] `MASTER_ENCRYPTION_KEY` è di **64 caratteri hex**.
- [ ] `LOG_IP_SALT` ≥ 32 caratteri.
- [ ] `INTERNAL_PYTHON_TOKEN` identico su backend e sidecar AI.
- [ ] `CORS_ORIGIN` / `FRONTEND_URL` / `BACKEND_URL` puntano ai domini reali (no `localhost`, no wildcard).

**Container e rete**

- [ ] `npm run prod:build` completa senza errori.
- [ ] `npm run prod:up` avvia tutti i servizi; `docker compose ps` mostra `healthy`.
- [ ] Solo `reverse-proxy` pubblica porte sull'host.
- [ ] MongoDB/Redis/AI non raggiungibili dall'esterno.
- [ ] Volumi `mongo_data`, `redis_data` montati e persistenti.

**Salute e smoke test**

- [ ] `curl /healthz` → `200` con `status: "ok"`.
- [ ] `curl /readyz` → `200` con tutti i `checks` `ok`.
- [ ] Login funzionante (cookie `Secure + HttpOnly + SameSite=None` in prod).
- [ ] Creazione post funzionante.
- [ ] WebSocket (Socket.IO) connesso con JWT valido all'handshake.
- [ ] Upload immagine completato (Cloudinary configurato).
- [ ] `/readyz` ritorna `503` con `failing` esplicito se si ferma Mongo/Redis/AI (test negativo).

**Moderazione AI**

- [ ] `AI_MODERATION_MODE=strict` in produzione.
- [ ] Timeout / retry / circuit breaker valorizzati.
- [ ] Nessun contenuto sensibile nei log di moderazione.

**Operatività**

- [ ] Backup schedulato attivo e primo backup verificato.
- [ ] Procedura di rollback (Render / Vercel / Docker / MongoDB) validata a secco.
- [ ] IP nei log hashati via `LOG_IP_SALT`.
- [ ] `DISABLE_RATE_LIMIT` **non** attivo in produzione.

---

## 9. Troubleshooting

| Sintomo | Causa probabile | Azione |
| --- | --- | --- |
| Container backend in `Restarting` | variabile obbligatoria mancante | `npm run prod:logs` → cerca il messaggio di `validate-env.js` |
| `/readyz` 503 su `mongodb` | credenziali/URI errati o DB non pronto | verifica `MONGO_URI` e healthcheck `mongo` |
| `/readyz` 503 su `redis` | `REDIS_PASSWORD` errata o Redis non pronto | controlla `redis-cli -a "$REDIS_PASSWORD" ping` |
| `/readyz` 503 su `aiService` | sidecar non raggiungibile (mode `strict`) | verifica `python-ai` healthy e `INTERNAL_PYTHON_TOKEN` |
| Healthcheck proxy fallisce | config nginx non valida | `docker compose logs reverse-proxy`, `nginx -t` |
