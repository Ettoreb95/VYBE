/**
 * QA harness — percorso REALE BullMQ/notifiche (fuori da jest).
 *
 * Perché non è un test jest: `backend/jest.config.cjs` mappa `bullmq` e `ioredis`
 * ai mock (`moduleNameMapper`), quindi dentro jest il percorso reale non è
 * esercitabile. Questo harness importa i moduli REALI della queue/worker e usa
 * Redis + MongoDB reali.
 *
 * Non è un mock del provider: Redis e Mongo devono essere reali.
 * Se Redis non è raggiungibile, l'harness registra BLOCKED ed esce con exit 2
 * (nessun falso verde). Vedi "Exit code" qui sotto.
 *
 * Uso (namespace/DB QA dedicati):
 *   QA_MODE=<mode> node scripts/qa-notification-queue-real-path.mjs
 *
 * Exit code (contratto verificabile dal processo chiamante):
 *   0 = almeno un caso eseguito e tutti PASS
 *   1 = uno o più FAIL
 *   2 = uno o più BLOCKED, senza FAIL (es. Redis/Mongo non raggiungibili)
 *   3 = nessun caso eseguito (non deve risultare PASS)
 *   4 = errore imprevisto di esecuzione
 *
 * Mode (mappati sui casi del task):
 *   no-worker          (A) nessun worker: job in attesa, nessuna notifica persistita
 *   with-worker        (B,H) worker avviato: job consumato, notifica persistita, shutdown pulito
 *   dedupe             (D) retry/re-delivery dello stesso job: nessun duplicato
 *                          (percorso LEGACY: job senza eventId → identità job-scoped)
 *   event-identity     (A–E) identità stabile dell'evento (eventId):
 *                          A stesso eventId riconsegnato → 1 documento
 *                          B due cicli di vita della coda con Mongo PRESERVATO →
 *                            due documenti legittimi (jobId riusato, nessuna collisione)
 *                          C stesso evento, destinatari diversi → 1 notifica ciascuno
 *                          D elaborazione concorrente stesso evento → 1 documento
 *                          E retry/fallback stesso eventId → nessun doppio documento
 *   mongo-unreachable  (E) Mongo irraggiungibile all'avvio: worker esce != 0, nessun job consumato
 *   mongo-flap         (E,F) Mongo cade durante il consumo e poi torna: nessun falso
 *                          completamento; al recupero retry e persistenza secondo la policy
 *   redis-down         (G) Redis indisponibile all'enqueue: fallback persistenza diretta
 *
 * Env richieste: MONGO_URI (DB QA dedicato, es. .../vybe_qa_<RUN_ID>).
 * Env opzionali: REDIS_HOST (127.0.0.1), REDIS_PORT (6379), REDIS_PASSWORD.
 *
 * Nessun dato personale reale: solo ObjectId sintetici.
 */

// ── Env PRIMA di qualunque import dei moduli applicativi ────────────────────
// (notificationQueue/notificationWorker leggono questi env a tempo di eval)
if (process.env.NODE_ENV === 'test' || !process.env.NODE_ENV) {
  process.env.NODE_ENV = 'development';
}
process.env.REDIS_DISABLED = 'false';

import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import Redis from 'ioredis';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = path.resolve(__dirname, '..');

const MODE = process.env.QA_MODE || 'no-worker';
const REDIS_HOST = process.env.REDIS_HOST || '127.0.0.1';
const REDIS_PORT = parseInt(process.env.REDIS_PORT || '6379', 10);
const REDIS_PASSWORD = process.env.REDIS_PASSWORD || undefined;
const MONGO_URI = process.env.MONGO_URI;
const HEARTBEAT_PATH = process.env.WORKER_HEARTBEAT_PATH || '';
const QUEUE = 'notifications';
// Istanza MongoDB dedicata ai casi di outage, avviata/arrestata dall'harness.
const FLAP_PORT = parseInt(process.env.QA_FLAP_PORT || '27019', 10);
const MONGO_BIN = process.env.QA_MONGO_BIN || '/usr/local/bin/mongod';
const MONGO_DBPATH = process.env.QA_MONGO_DBPATH || '/tmp/vybe-qa-mongo-flap';
// Per il caso E1 (Mongo irraggiungibile) non serve alcun Mongo all'avvio.
const NEEDS_MONGO_AT_START = MODE !== 'mongo-unreachable';

const log = (...a) => console.log('[qa-notify]', ...a);
const results = [];
function record(status, name, detail = '') {
  results.push({ status, name, detail });
  console.log(`${status.padEnd(7)} - ${name}${detail ? ` :: ${detail}` : ''}`);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// Non tutte le operazioni di chiusura/attesa si risolvono con Redis indisponibile:
// limitiamo ogni attesa per evitare che l'harness resti appeso.
function withTimeout(promise, ms, fallback = null) {
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    sleep(ms).then(() => fallback),
  ]);
}

async function waitFor(fn, predicate, { timeoutMs = 15000, intervalMs = 500 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await fn();
    if (predicate(last)) return last;
    await sleep(intervalMs);
  }
  return last;
}

async function redisReachable() {
  const probe = new Redis({
    host: REDIS_HOST,
    port: REDIS_PORT,
    password: REDIS_PASSWORD,
    lazyConnect: true,
    maxRetriesPerRequest: null,
    retryStrategy: () => null,
  });
  try {
    probe.on('error', () => {});
    await probe.connect();
    await probe.ping();
    return true;
  } catch {
    return false;
  } finally {
    try {
      probe.disconnect();
    } catch {}
  }
}

function tcpOpen(port) {
  return new Promise((resolve) => {
    const s = net.connect({ port, host: '127.0.0.1' });
    const done = (v) => {
      try {
        s.destroy();
      } catch {}
      resolve(v);
    };
    s.on('connect', () => done(true));
    s.on('error', () => done(false));
    s.setTimeout(1500, () => done(false));
  });
}

/** Avvia l'istanza MongoDB dedicata ai casi di outage. */
async function startMongod() {
  fs.mkdirSync(MONGO_DBPATH, { recursive: true });
  const child = spawn(
    MONGO_BIN,
    ['--dbpath', MONGO_DBPATH, '--port', String(FLAP_PORT), '--bind_ip', '127.0.0.1'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  child.stdout.on('data', () => {});
  child.stderr.on('data', () => {});
  await waitFor(() => tcpOpen(FLAP_PORT), Boolean, { timeoutMs: 30000, intervalMs: 300 });
  await sleep(800);
  return child;
}

/** Arresta l'istanza MongoDB dedicata e attende la chiusura della porta. */
async function stopMongod(child) {
  if (!child) return;
  child.kill('SIGTERM');
  await waitFor(
    () => tcpOpen(FLAP_PORT),
    (open) => !open,
    { timeoutMs: 20000, intervalMs: 300 },
  );
}

async function main() {
  if (!MONGO_URI) {
    record('BLOCKED', 'config', 'MONGO_URI non impostata');
    return;
  }

  const redisUp = await redisReachable();
  if (MODE !== 'redis-down' && !redisUp) {
    record(
      'BLOCKED',
      'redis',
      `Redis non raggiungibile su ${REDIS_HOST}:${REDIS_PORT} → nessun falso verde`,
    );
    return;
  }

  // Il modello va importato PRIMA di connect/purge: la registrazione dello
  // schema non richiede una connessione attiva (mongoose bufferizza).
  const { default: Notification } = await import('../models/notification.model.js');

  // ObjectId sintetici (nessun dato personale reale) generati prima del purge.
  const A = new mongoose.Types.ObjectId();
  const B = new mongoose.Types.ObjectId();
  const C = new mongoose.Types.ObjectId();

  // Il worker di sua iniziativa non deve mai iniziare a consumare senza Mongo:
  // per il caso E il DB deve esistere/essere raggiungibile in partenza.
  let mongodChild = null;
  if (MODE === 'mongo-flap') {
    mongodChild = await startMongod();
    log(`mongod dedicato avviato su 127.0.0.1:${FLAP_PORT} (dbpath ${MONGO_DBPATH})`);
  }
  if (NEEDS_MONGO_AT_START) {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    // Isolamento del run: la dedupeKey è `notification:<jobId>` e gli id di
    // BullMQ ripartono da 1 quando la Redis/coda viene ripulita tra i run. Se
    // resta un documento di un run precedente con lo stesso dedupeKey, l'upsert
    // idempotente lo considera "già persistito" e non crea il documento atteso
    // (falso negativo). Il DB connesso è QA dedicato e contiene solo identificatori
    // sintetici: si rimuovono soltanto i documenti prodotti dal percorso worker
    // (quelli che hanno una dedupeKey), senza toccare dati non-QA.
    try {
      const purged = await Notification.deleteMany({ dedupeKey: { $exists: true } });
      log(`purge isolamento run: rimossi ${purged.deletedCount ?? 0} documenti con dedupeKey`);
    } catch (error) {
      log('warn', `purge iniziale non riuscito: ${error?.message || error}`);
    }
  }
  const { createNotification, persistAndEmitNotification } =
    await import('../utils/notificationHelper.js');
  const { notificationQueue, enqueueNotification } = await import('../queues/notificationQueue.js');

  log(`mode=${MODE} redis=${REDIS_HOST}:${REDIS_PORT} db=${mongoose.connection.name}`);

  const admin = new Redis({
    host: REDIS_HOST,
    port: REDIS_PORT,
    password: REDIS_PASSWORD,
    lazyConnect: true,
    maxRetriesPerRequest: null,
    retryStrategy: () => null,
  });
  try {
    await admin.connect();
    admin.on('error', () => {});
  } catch {
    /* in redis-down non c'è admin */
  }

  const counts = async () => ({
    wait: await admin.llen(`bull:${QUEUE}:wait`).catch(() => -1),
    active: await admin.llen(`bull:${QUEUE}:active`).catch(() => -1),
    completed: await admin.zcard(`bull:${QUEUE}:completed`).catch(() => -1),
    failed: await admin.zcard(`bull:${QUEUE}:failed`).catch(() => -1),
    delayed: await admin.zcard(`bull:${QUEUE}:delayed`).catch(() => -1),
  });
  const dbCount = () => Notification.countDocuments({ recipient: B });
  const dbDocs = () => Notification.find({ recipient: B }).lean();
  const countByDedupeKey = (dedupeKey) => Notification.countDocuments({ dedupeKey });

  // Simula l'inizio di un NUOVO ciclo di vita della coda: rimuove SOLO le chiavi
  // `bull:notifications:*` della Redis QA dedicata (compreso il contatore id di
  // BullMQ, che così riparte da 1). NON tocca MongoDB: i documenti già persistiti
  // restano, come richiesto dal caso B.
  const flushQueueNamespace = async () => {
    let cursor = '0';
    let deleted = 0;
    do {
      const [next, keys] = await admin.scan(cursor, 'MATCH', `bull:${QUEUE}:*`, 'COUNT', 200);
      cursor = next;
      if (keys.length) deleted += await admin.del(...keys);
    } while (cursor !== '0');
    return deleted;
  };

  let worker = null;
  let workerExit = null;

  const readHeartbeat = () => {
    try {
      return JSON.parse(fs.readFileSync(HEARTBEAT_PATH, 'utf8'));
    } catch {
      return null;
    }
  };

  const startWorker = () => {
    if (HEARTBEAT_PATH) {
      try {
        fs.unlinkSync(HEARTBEAT_PATH);
      } catch {}
    }
    worker = spawn(process.execPath, ['scripts/notificationWorker.js'], {
      cwd: BACKEND_DIR,
      env: { ...process.env, NODE_ENV: 'development', REDIS_DISABLED: 'false' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    worker.stdout.on('data', (d) => log('[worker:out]', String(d).trim()));
    worker.stderr.on('data', (d) => log('[worker:err]', String(d).trim()));
    worker.on('exit', (code, signal) => {
      workerExit = { code, signal };
      log(`[worker] exited code=${code} signal=${signal}`);
    });
  };

  /** Attende che il worker sia pronto (heartbeat fresco, Mongo+Redis ready). */
  const waitWorkerReady = async (timeoutMs = 25000) => {
    if (!HEARTBEAT_PATH) {
      await sleep(2500);
      return null;
    }
    return waitFor(readHeartbeat, (hb) => Boolean(hb && hb.mongoReady && hb.redisReady), {
      timeoutMs,
      intervalMs: 400,
    });
  };

  const stopWorker = async ({ expectClean = false } = {}) => {
    if (!worker) return;
    workerExit = null;
    worker.kill('SIGTERM');
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline && workerExit === null) await sleep(250);
    if (workerExit === null) {
      worker.kill('SIGKILL');
      await sleep(500);
    }
    if (expectClean) {
      record(
        workerExit && workerExit.code === 0 ? 'PASS' : 'FAIL',
        'H: arresto controllato SIGTERM',
        `exit=${JSON.stringify(workerExit)} (atteso code=0 entro timeout)`,
      );
    }
  };

  try {
    if (MODE === 'no-worker') {
      // (A) Topologia di produzione storica: API con Redis attivo, nessun worker.
      // I contatori BullMQ sono globali alla coda e condivisi tra i mode della
      // stessa Redis QA: si ragiona per delta, non su valori assoluti.
      const before = await counts();
      const r = await createNotification('follow', A, B);
      log(`createNotification → ${r === null ? 'enqueued (null)' : 'documento'}`);
      const waited = await waitFor(counts, (c) => c.wait >= 1, { timeoutMs: 6000 });
      await sleep(3000);
      const c = await counts();
      const persisted = await dbCount();
      log('redis queue counters:', JSON.stringify(c));
      record(
        waited.wait >= 1 ? 'PASS' : 'FAIL',
        'A: job in attesa (wait) senza worker',
        `wait=${c.wait} active=${c.active} delayed=${c.delayed}`,
      );
      record(
        persisted === 0 ? 'PASS' : 'FAIL',
        'A: nessuna notifica persistita senza worker (P0 riprodotto)',
        `documents=${persisted} (atteso 0)`,
      );
      record(
        c.completed === before.completed ? 'PASS' : 'FAIL',
        'A: nessun job completato falsamente',
        `completed=${before.completed}→${c.completed} (delta=${c.completed - before.completed}) failed=${c.failed}`,
      );
    } else if (MODE === 'with-worker') {
      // (B) Worker avviato: consuma il job e persiste la notifica.
      startWorker();
      const hb = await waitWorkerReady();
      record(
        hb && hb.mongoReady && hb.redisReady ? 'PASS' : 'FAIL',
        'B: worker pronto (mongo+redis ready, adapter attivo)',
        hb ? `pid=${hb.pid}` : 'heartbeat assente',
      );

      const r = await createNotification('like', A, B);
      log(`createNotification → ${r === null ? 'enqueued (null)' : 'documento'}`);
      const persisted = await waitFor(dbCount, (n) => n > 0, { timeoutMs: 20000 });
      const c = await counts();
      log('redis queue counters:', JSON.stringify(c));
      record(
        persisted > 0 ? 'PASS' : 'FAIL',
        'B: worker standalone consuma e persiste',
        `documents=${persisted} :: wait=${c.wait} active=${c.active} completed=${c.completed} failed=${c.failed}`,
      );
      record(
        c.completed >= 1 ? 'PASS' : 'FAIL',
        'B: job marcato completed',
        `completed=${c.completed} failed=${c.failed}`,
      );
      const docs = await dbDocs();
      record(
        docs.length === 1 && docs[0].dedupeKey ? 'PASS' : 'FAIL',
        'B: documento con dedupeKey = identità evento',
        `dedupeKey=${docs[0]?.dedupeKey} type=${docs[0]?.type}`,
      );

      await stopWorker({ expectClean: true });
      // (H) Nessun processo/risorsa abbandonata.
      await sleep(500);
      record(
        workerExit === null ? 'FAIL' : 'PASS',
        'H: processo worker terminato (nessun orfano)',
        `exit=${JSON.stringify(workerExit)}`,
      );
      record(
        !readHeartbeat() || readHeartbeat()?.shuttingDown === true ? 'PASS' : 'INFO',
        'H: heartbeat finale marcato shuttingDown',
        JSON.stringify(readHeartbeat()),
      );
    } else if (MODE === 'dedupe') {
      // (D) Riavvio/retry: lo stesso job non deve produrre una seconda notifica.
      startWorker();
      await waitWorkerReady();

      const job = await enqueueNotification({
        type: 'comment',
        senderId: A,
        receiverId: B,
        refId: new mongoose.Types.ObjectId(),
        refModel: 'Post',
      });
      const jobId = String(job?.id);
      log(`enqueued jobId=${jobId}`);
      const n = await waitFor(dbCount, (v) => v > 0, { timeoutMs: 20000 });
      const firstDocs = await dbDocs();
      record(
        n === 1 && firstDocs[0]?.dedupeKey === `notification:${jobId}` ? 'PASS' : 'FAIL',
        'D: prima consegna → 1 documento con dedupeKey job-scoped',
        `documents=${n} dedupeKey=${firstDocs[0]?.dedupeKey} expected=notification:${jobId}`,
      );

      // Simula un retry/re-delivery dello STESSO job dopo la persistenza:
      // BullMQ, in caso di stall recovery o retry, ri-consegna lo stesso jobId
      // con gli stessi dati (hash `bull:<queue>:<id>` ancora presente).
      await admin.zrem(`bull:${QUEUE}:completed`, jobId).catch(() => {});
      await admin.lpush(`bull:${QUEUE}:wait`, jobId).catch(() => {});
      log(`re-injected jobId=${jobId} in wait (retry simulato)`);

      const after = await waitFor(dbCount, (v) => v > 1, { timeoutMs: 8000, intervalMs: 500 });
      const docs = await dbDocs();
      record(
        docs.length === 1 ? 'PASS' : 'FAIL',
        'D: re-delivery dello stesso job → nessun duplicato',
        `documents=${docs.length} (atteso 1)`,
      );
      void after;

      // Idempotenza diretta dello strato di persistenza (stesso eventId).
      const evDirect = randomUUID();
      await persistAndEmitNotification({
        type: 'like',
        senderId: A,
        receiverId: B,
        eventId: evDirect,
      });
      await persistAndEmitNotification({
        type: 'like',
        senderId: A,
        receiverId: B,
        eventId: evDirect,
      });
      const directCount = await Notification.countDocuments({
        recipient: B,
        dedupeKey: `event:${evDirect}:recipient:${B}`,
      });
      record(
        directCount === 1 ? 'PASS' : 'FAIL',
        'D: persistAndEmitNotification idempotente su eventId',
        `documents=${directCount} (atteso 1)`,
      );

      await stopWorker();
    } else if (MODE === 'event-identity') {
      // (A–E) Identità stabile dell'evento applicativo (eventId), fuori dal
      // contatore BullMQ. Il DB QA è stato ripulito all'avvio (purge sopra).
      await flushQueueNamespace(); // lifecycle coda nuova: jobId riparte da 1
      startWorker();
      const hb = await waitWorkerReady();
      record(
        hb && hb.mongoReady ? 'PASS' : 'FAIL',
        'event-identity: worker pronto',
        hb ? `pid=${hb.pid}` : 'heartbeat assente',
      );

      // Verifica REALE dell'indice unico parziale nel DB QA (non basta la
      // dichiarazione Mongoose): interroga il catalogo degli indici della
      // collection. Il test D (concorrenza) ne prova poi l'enforcement reale.
      const getDedupeIndex = async () => {
        const idxs = await Notification.collection.indexes().catch(() => []);
        return idxs.find((i) => i.name === 'dedupeKey_unique') || null;
      };
      const dedupeIdx = await waitFor(getDedupeIndex, Boolean, {
        timeoutMs: 10000,
        intervalMs: 500,
      });
      record(
        dedupeIdx && dedupeIdx.unique === true && !!dedupeIdx.partialFilterExpression
          ? 'PASS'
          : 'FAIL',
        'indice unico parziale dedupeKey_unique presente e conforme nel DB QA',
        dedupeIdx ? JSON.stringify(dedupeIdx) : 'indice assente',
      );

      // ── A: stesso eventId riconsegnato → un solo documento ────────────────
      const evA = randomUUID();
      const jobA = await enqueueNotification({
        type: 'like',
        senderId: A,
        receiverId: B,
        eventId: evA,
      });
      const jobIdA = String(jobA?.id);
      const keyA = `event:${evA}:recipient:${B}`;
      await waitFor(
        () => countByDedupeKey(keyA),
        (n) => n > 0,
        { timeoutMs: 20000 },
      );
      const nA1 = await countByDedupeKey(keyA);
      // Re-delivery dello STESSO job (stall recovery/retry): stesso jobId e stessi dati.
      await admin.zrem(`bull:${QUEUE}:completed`, jobIdA).catch(() => {});
      await admin.lpush(`bull:${QUEUE}:wait`, jobIdA).catch(() => {});
      await sleep(3000);
      const nA2 = await countByDedupeKey(keyA);
      record(
        nA1 === 1 && nA2 === 1 ? 'PASS' : 'FAIL',
        'A: stesso eventId riconsegnato → un solo documento',
        `jobId=${jobIdA} dedupeKey=${keyA} dopoPrima=${nA1} dopoReDelivery=${nA2}`,
      );

      // ── E: retry/fallback con lo STESSO eventId → nessun doppio documento ──
      const evE = randomUUID();
      await persistAndEmitNotification({
        type: 'comment',
        senderId: A,
        receiverId: B,
        eventId: evE,
      });
      await persistAndEmitNotification({
        type: 'comment',
        senderId: A,
        receiverId: B,
        eventId: evE,
      });
      const nE = await countByDedupeKey(`event:${evE}:recipient:${B}`);
      record(
        nE === 1 ? 'PASS' : 'FAIL',
        'E: retry/fallback con lo stesso eventId → nessun doppio documento',
        `documents=${nE} (atteso 1)`,
      );

      // ── C: stesso evento, destinatari diversi → una notifica per destinatario
      const evC = randomUUID();
      await enqueueNotification({ type: 'follow', senderId: A, receiverId: B, eventId: evC });
      await enqueueNotification({ type: 'follow', senderId: A, receiverId: C, eventId: evC });
      const keyCB = `event:${evC}:recipient:${B}`;
      const keyCC = `event:${evC}:recipient:${C}`;
      await waitFor(
        () => Promise.all([countByDedupeKey(keyCB), countByDedupeKey(keyCC)]),
        ([b, c]) => b > 0 && c > 0,
        { timeoutMs: 20000 },
      );
      const nCB = await countByDedupeKey(keyCB);
      const nCC = await countByDedupeKey(keyCC);
      record(
        nCB === 1 && nCC === 1 ? 'PASS' : 'FAIL',
        'C: stesso evento per destinatari diversi → una notifica per destinatario',
        `recipientB=${nCB} recipientC=${nCC} (attesi 1 e 1)`,
      );

      // ── D: elaborazione concorrente dello stesso evento → un solo documento ─
      const evD = randomUUID();
      await Promise.all([
        persistAndEmitNotification({ type: 'like', senderId: A, receiverId: B, eventId: evD }),
        persistAndEmitNotification({ type: 'like', senderId: A, receiverId: B, eventId: evD }),
        persistAndEmitNotification({ type: 'like', senderId: A, receiverId: B, eventId: evD }),
      ]);
      const nD = await countByDedupeKey(`event:${evD}:recipient:${B}`);
      record(
        nD === 1 ? 'PASS' : 'FAIL',
        'D: elaborazione concorrente dello stesso evento → un solo documento',
        `documents=${nD} (atteso 1, vincolo unico + upsert)`,
      );

      // ── B: due cicli di vita della coda, MongoDB PRESERVATO ────────────────
      // Ciclo 1 (namespace ripulito → jobId=1).
      await stopWorker();
      await flushQueueNamespace();
      startWorker();
      await waitWorkerReady();
      const evB1 = randomUUID();
      const jobB1 = await enqueueNotification({
        type: 'like',
        senderId: A,
        receiverId: B,
        eventId: evB1,
      });
      const jobIdB1 = String(jobB1?.id);
      const keyB1 = `event:${evB1}:recipient:${B}`;
      await waitFor(
        () => countByDedupeKey(keyB1),
        (n) => n > 0,
        { timeoutMs: 20000 },
      );
      const nB1 = await countByDedupeKey(keyB1);

      // Ciclo 2: stop worker, flush SOLO Redis del namespace (Mongo NON toccato),
      // riavvio → jobId riparte da 1 con un evento applicativo diverso.
      await stopWorker();
      const flushed = await flushQueueNamespace();
      log(`caso B: flush namespace coda (${flushed} chiavi Redis rimosse), MongoDB preservato`);
      startWorker();
      await waitWorkerReady();
      const evB2 = randomUUID();
      const jobB2 = await enqueueNotification({
        type: 'like',
        senderId: A,
        receiverId: B,
        eventId: evB2,
      });
      const jobIdB2 = String(jobB2?.id);
      const keyB2 = `event:${evB2}:recipient:${B}`;
      await waitFor(
        () => countByDedupeKey(keyB2),
        (n) => n > 0,
        { timeoutMs: 20000 },
      );
      const nB2 = await countByDedupeKey(keyB2);
      const totalB = await Notification.countDocuments({
        recipient: B,
        dedupeKey: { $in: [keyB1, keyB2] },
      });
      record(
        jobIdB1 === jobIdB2 ? 'PASS' : 'INFO',
        'B: due cicli di vita con jobId riusato',
        `jobId ciclo1=${jobIdB1} ciclo2=${jobIdB2}`,
      );
      record(
        nB1 === 1 && nB2 === 1 && totalB === 2 ? 'PASS' : 'FAIL',
        'B: MongoDB preservato tra i cicli → due documenti legittimi',
        `key1=${nB1} key2=${nB2} tot=${totalB} (attesi 1,1,2; con identità job-scoped sarebbero collassati in 1)`,
      );

      await stopWorker();
    } else if (MODE === 'mongo-unreachable') {
      // (E1) Mongo irraggiungibile all'avvio → il worker NON deve consumare job.
      const UNREACHABLE = `mongodb://127.0.0.1:${FLAP_PORT + 100}/vybe_qa_unreachable`;
      const before = await counts();
      const job = await enqueueNotification({
        type: 'follow',
        senderId: A,
        receiverId: B,
      });
      log(`job in coda prima dell'avvio worker: id=${job?.id}`);
      process.env.MONGO_URI = UNREACHABLE;
      startWorker();
      const exited = await waitFor(
        () => workerExit,
        (v) => v !== null,
        { timeoutMs: 45000 },
      );
      const c = await counts();
      record(
        exited && exited.code !== 0 ? 'PASS' : 'FAIL',
        'E: avvio con Mongo irraggiungibile → exit code non-zero',
        `exit=${JSON.stringify(workerExit)} mongoUri=${UNREACHABLE.replace(/\/\/.*@/, '//***@')}`,
      );
      record(
        !readHeartbeat() ? 'PASS' : 'FAIL',
        'E: worker non è mai diventato pronto',
        `heartbeat=${JSON.stringify(readHeartbeat())}`,
      );
      record(
        c.completed === before.completed ? 'PASS' : 'FAIL',
        'E: nessun job completato falsamente',
        `completed=${before.completed}→${c.completed} (delta=${c.completed - before.completed}) wait=${c.wait} active=${c.active} failed=${c.failed}`,
      );
      await stopWorker();
    } else if (MODE === 'mongo-flap') {
      // (E2/F) Mongo cade mentre il worker consuma, poi torna disponibile.
      startWorker();
      const hb = await waitWorkerReady();
      record(
        hb && hb.mongoReady ? 'PASS' : 'FAIL',
        'F: worker pronto con Mongo raggiungibile',
        `pid=${hb?.pid}`,
      );

      await stopMongod(mongodChild);
      mongodChild = null;
      log('mongod dedicato arrestato (outage simulato)');

      // Contatori globali alla coda condivisa: si valuta il delta, non l'assoluto.
      const beforeOutage = await counts();
      const job = await enqueueNotification({ type: 'like', senderId: A, receiverId: B });
      const jobId = String(job?.id);
      log(`job enqueued durante l'outage: id=${jobId}`);

      await sleep(4000);
      const duringOutage = await counts();
      record(
        duringOutage.completed === beforeOutage.completed ? 'PASS' : 'FAIL',
        'E: nessun job completato falsamente con Mongo indisponibile',
        `completed=${beforeOutage.completed}→${duringOutage.completed} (delta=${duringOutage.completed - beforeOutage.completed}) wait=${duringOutage.wait} active=${duringOutage.active} failed=${duringOutage.failed} delayed=${duringOutage.delayed}`,
      );

      // Recupero Mongo: il job deve essere ritentato e persistito (attempts:3).
      mongodChild = await startMongod();
      log(`mongod dedicato riavviato su 127.0.0.1:${FLAP_PORT} (recupero)`);
      await mongoose.disconnect().catch(() => {});
      await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 });

      const completed = await waitFor(
        () => counts(),
        (c) => c.completed >= 1,
        { timeoutMs: 60000, intervalMs: 1000 },
      );
      const documents = await waitFor(
        () => dbCount(),
        (n) => n >= 1,
        {
          timeoutMs: 30000,
          intervalMs: 1000,
        },
      );
      const docs = await dbDocs();
      record(
        completed.completed >= 1 ? 'PASS' : 'FAIL',
        'F: al recupero il job viene ritentato e completato',
        `completed=${completed.completed} failed=${completed.failed} delayed=${completed.delayed}`,
      );
      record(
        documents === 1 && docs[0]?.dedupeKey === `notification:${jobId}` ? 'PASS' : 'FAIL',
        'F: persistenza unica dopo il recupero (nessun duplicato)',
        `documents=${documents} dedupeKey=${docs[0]?.dedupeKey} expected=notification:${jobId}`,
      );
      await stopWorker();
    } else if (MODE === 'redis-down') {
      // (G) Redis non raggiungibile: il codice degrada a persistenza diretta.
      // Nota: con Redis giù `queue.add` connesso in lazy mode resta in attesa
      // finché BullMQ non esaurisce i tentativi; la persistenza avviene nel
      // ramo catch di `createNotification`. Misuriamo la latenza reale.
      const t0 = Date.now();
      const outcome = await Promise.race([
        createNotification('comment', A, B).then((r) => ({ kind: 'resolved', r })),
        sleep(40000).then(() => ({ kind: 'timeout' })),
      ]);
      const latencyMs = Date.now() - t0;
      await sleep(1000);
      const persisted = await dbCount();
      const docs = await dbDocs();
      record(
        persisted === 1 ? 'PASS' : 'FAIL',
        'G: Redis indisponibile → fallback persistenza diretta (nessuna perdita)',
        `documents=${persisted} type=${docs[0]?.type} outcome=${outcome.kind} latencyMs=${latencyMs}`,
      );
      record(
        outcome.kind === 'resolved' ? 'PASS' : 'INFO',
        'G: createNotification ritorna dopo il fallback',
        `outcome=${outcome.kind} latencyMs=${latencyMs} (limite noto: attesa tentativi BullMQ)`,
      );
    } else {
      record('BLOCKED', 'mode', `QA_MODE sconosciuto: ${MODE}`);
    }
  } finally {
    await stopWorker();
    try {
      await stopMongod(mongodChild);
    } catch {}
    try {
      await withTimeout(Notification.deleteMany({ recipient: { $in: [A, B, C] } }), 3000);
    } catch {}
    try {
      await withTimeout(notificationQueue?.close?.(), 3000);
    } catch {}
    try {
      const { default: redisClient } = await import('../config/redis.js');
      await withTimeout(redisClient?.quit?.(), 3000);
    } catch {}
    try {
      admin.disconnect();
    } catch {}
    try {
      await withTimeout(mongoose.disconnect(), 3000);
    } catch {}
  }
}

// Errore imprevisto di esecuzione: il cleanup è già stato eseguito dal finally
// di main(); qui si registra solo per derivare l'exit code.
let unexpectedError = null;
try {
  await main();
} catch (error) {
  unexpectedError = error;
}

const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;
const blocked = results.filter((r) => r.status === 'BLOCKED').length;
console.log(`\n[qa-notify] MODO=${MODE} PASS=${passed} FAIL=${failed} BLOCKED=${blocked}`);

// Contratto exit code (verificabile dal processo chiamante, non dal solo testo):
//   0 = almeno un caso eseguito e tutti PASS
//   1 = uno o più FAIL
//   2 = uno o più BLOCKED, senza FAIL
//   3 = nessun caso eseguito (non deve risultare PASS)
//   4 = errore imprevisto di esecuzione
let exitCode = 0;
if (unexpectedError) {
  console.error(`[qa-notify] ERRORE IMPREVISTO: ${unexpectedError?.stack || unexpectedError}`);
  exitCode = 4;
} else if (failed > 0) {
  exitCode = 1;
} else if (blocked > 0) {
  exitCode = 2;
} else if (passed === 0) {
  exitCode = 3;
}
process.exit(exitCode);
