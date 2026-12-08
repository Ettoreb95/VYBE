# VYBE — QA Reproducibility: notifiche (BullMQ / worker / realtime)

Documento operativo per rendere il percorso notifiche **verificabile da checkout
pulito** con soli servizi QA dedicati. Nessun segreto reale è contenuto qui.

## 1. Perché questi harness non sono test jest

`backend/jest.config.cjs` mappa `bullmq` e `ioredis` ai mock (`moduleNameMapper`):
dentro jest il **percorso reale** della coda non è esercitabile. Gli harness
`backend/scripts/qa-notification-*.mjs` girano **fuori da jest**, importano i
moduli reali e usano **Redis + MongoDB reali**.

## 2. Prerequisiti

- Node.js >= 20 (verificato su v22).
- MongoDB dedicato alla run.
- Redis dedicato alla run (richiesto dagli harness; non sostituibile con mock).
- Configurazione esterna **non versionata** (vedi `qa.env.example`).

## 3. Variabili d'ambiente

| Variabile | Usata da | Note |
|---|---|---|
| `MONGO_URI` | entrambi gli harness, worker, API | DB QA **dedicato** alla run (es. `vybe_qa_<RUN_ID>`) |
| `REDIS_HOST` | entrambi gli harness | default `127.0.0.1` |
| `REDIS_PORT` | entrambi gli harness | default `6379` |
| `REDIS_PASSWORD` | entrambi gli harness | opzionale |
| `REDIS_SOCKET_ADAPTER` | harness realtime | `true` per la consegna cross-process |
| `JWT_ACCESS_SECRET` | harness realtime | segreto **temporaneo** per run, mai stampato |
| `QA_MODE` | harness queue | `no-worker` \| `with-worker` \| `dedupe` \| `event-identity` \| `mongo-unreachable` \| `mongo-flap` \| `redis-down` |
| `WORKER_HEARTBEAT_PATH` (o `WORKER_HEARTBEAT_DIR`) | worker, harness queue | percorso/directory heartbeat (opzionale); default `<repo>/backend/var/notification-worker-heartbeat.json` |
| `QA_FLAP_PORT`, `QA_MONGO_BIN`, `QA_MONGO_DBPATH` | harness queue (casi `mongo-*`) | istanza Mongo di outage gestita dall'harness |

Template senza segreti: [`qa.env.example`](./qa.env.example).

## 4. Servizi QA dedicati

Avviare istanze isolate (porte/DB non condivisi con dev/prod):

```bash
# MongoDB dedicato
mkdir -p /tmp/vybe-qa-mongo
mongod --dbpath /tmp/vybe-qa-mongo --port 27017 --bind_ip 127.0.0.1

# Redis dedicato (nessuna persistenza su disco per la run)
redis-server --port 6379 --save '' --appendonly no
```

Non usare il DB di sviluppo/produzione e non cancellare volumi o code condivise.

## 5. Esecuzione degli harness

```bash
# Harness queue (identità evento + regressione), percorso reale
QA_MODE=event-identity \
MONGO_URI=mongodb://127.0.0.1:27017/vybe_qa_<RUN_ID> \
node backend/scripts/qa-notification-queue-real-path.mjs

# Harness realtime cross-process
MONGO_URI=mongodb://127.0.0.1:27017/vybe_qa_<RUN_ID> \
REDIS_SOCKET_ADAPTER=true \
JWT_ACCESS_SECRET=<temporaneo-per-run> \
node backend/scripts/qa-notification-realtime-crossprocess.mjs
```

## 6. Contratto exit code (verificabile dal processo chiamante)

Entrambi gli harness chiudono le connessioni (finally) **prima** dell'uscita.

| Exit | Significato |
|---|---|
| `0` | almeno un caso eseguito e **tutti PASS** |
| `1` | uno o più **FAIL** |
| `2` | uno o più **BLOCKED**, senza FAIL (es. Redis/Mongo/JWT non disponibili) |
| `3` | **nessun caso eseguito** (non deve risultare PASS) |
| `4` | **errore imprevisto** di esecuzione |

Un esito `BLOCKED` non è mai un falso verde. Verificare sempre l'exit code
(`echo $?`), non solo il testo stampato.

## 7. Controlli aggiuntivi (nessun Redis richiesto)

```bash
# Backend
npm ci
npm run lint
npm run format:check
npm test          # jest (usa i mock di bullmq/ioredis)

# Frontend
npm ci
npm run lint
npm run format:check
npm test          # vitest
npm run build     # build fresca per lo smoke
```

## 8. Segreti

- Nessun segreto reale versionato.
- Generare segreti temporanei per run e non stamparli nei log/report.
- La crittografia dell'applicazione non è modificata da questi harness.
