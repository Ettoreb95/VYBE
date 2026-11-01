/**
 * QA harness — consegna REALTIME cross-process delle notifiche.
 *
 * Scenario (casi C del task):
 *   - un processo "API" ospita i client Socket.IO (usa il layer reale
 *     `initSocketServer` + auth JWT + adapter Redis);
 *   - il worker BullMQ gira in un PROCESSO SEPARATO (spawn di
 *     `scripts/notificationWorker.js`) e quindi ha un'istanza Socket.IO locale
 *     che NON deve essere usata per raggiungere i client: la consegna deve
 *     passare dall'adapter Redis/pub-sub.
 *
 * Si verifica per follow/like/commento:
 *   - documento persistito (recipient/sender/type/ref/dedupeKey);
 *   - evento `newNotification` ricevuto dal browser client connesso al processo API;
 *   - badge (`GET /api/v1/notifications/unread-count`) coerente.
 *
 * Controllo di consegna: emula il caso "processo morto dopo la persistenza ma
 * prima dell'emissione realtime" → il retry con lo stesso eventId NON rievidenzia
 * l'evento (realtime best-effort, nessun replay); lo stato resta recuperabile via
 * REST (lista + badge).
 *
 * Uso:
 *   node scripts/qa-notification-realtime-crossprocess.mjs
 *
 * Env: MONGO_URI (DB QA), REDIS_HOST/PORT/PASSWORD, REDIS_SOCKET_ADAPTER=true,
 *      JWT_ACCESS_SECRET (da backend/.env). Nessun segreto viene stampato.
 *
 * Exit code (contratto verificabile dal processo chiamante):
 *   0 = almeno un caso eseguito e tutti PASS
 *   1 = uno o più FAIL
 *   2 = uno o più BLOCKED, senza FAIL (es. Redis/Mongo/JWT non disponibili)
 *   3 = nessun caso eseguito (non deve risultare PASS)
 *   4 = errore imprevisto di esecuzione
 */

if (process.env.NODE_ENV === 'test' || !process.env.NODE_ENV) {
  process.env.NODE_ENV = 'development';
}
process.env.REDIS_DISABLED = 'false';
process.env.REDIS_SOCKET_ADAPTER = 'true';

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = path.resolve(__dirname, '..');
const FRONTEND_DIR = path.resolve(BACKEND_DIR, '..', 'frontend');

// Segreti/JWT e resto della config di sviluppo dal .env del backend
// (dotenv non sovrascrive le variabili QA già presenti nell'ambiente).
const dotenv = (await import('dotenv')).default;
dotenv.config({ path: path.resolve(BACKEND_DIR, '.env') });

const MONGO_URI = process.env.MONGO_URI;
const HEARTBEAT_PATH = process.env.WORKER_HEARTBEAT_PATH || '';
const PORT_LABEL = 'api-qa';

const log = (...a) => console.log('[qa-realtime]', ...a);
const results = [];
function record(status, name, detail = '') {
  results.push({ status, name, detail });
  console.log(`${status.padEnd(7)} - ${name}${detail ? ` :: ${detail}` : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, predicate, { timeoutMs = 15000, intervalMs = 200 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await fn();
    if (predicate(last)) return last;
    await sleep(intervalMs);
  }
  return last;
}

async function main() {
  if (!MONGO_URI) {
    record('BLOCKED', 'config', 'MONGO_URI non impostata');
    return;
  }
  if (!process.env.JWT_ACCESS_SECRET) {
    record('BLOCKED', 'config', 'JWT_ACCESS_SECRET non disponibile');
    return;
  }

  const { default: express } = await import('express');
  const { default: cookieParser } = await import('cookie-parser');
  const { default: mongoose } = await import('mongoose');
  const { default: jwt } = await import('jsonwebtoken');

  const requireFromFrontend = createRequire(path.join(FRONTEND_DIR, 'package.json'));
  const { io: ioClient } = requireFromFrontend('socket.io-client');

  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  const { default: Notification } = await import('../models/notification.model.js');
  const { createNotification, persistAndEmitNotification } =
    await import('../utils/notificationHelper.js');
  const { default: notificationRoutes } = await import('../routes/notification.routes.js');
  const { initSocketServer, getSocketHealth } = await import('../socket/index.js');
  const { default: redisClient } = await import('../config/redis.js');

  const A = new mongoose.Types.ObjectId();
  const B = new mongoose.Types.ObjectId();
  const jwtB = jwt.sign(
    { userId: B.toString(), jti: crypto.randomUUID() },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: '1h' },
  );

  // ── Processo API: HTTP + layer Socket.IO reale ────────────────────────────
  const app = express();
  app.use(cookieParser());
  app.use('/api/v1/notifications', notificationRoutes);
  const server = http.createServer(app);
  const apiIo = await initSocketServer(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  log(`API QA in ascolto su ${baseUrl} pid=${process.pid} label=${PORT_LABEL}`);

  const health = getSocketHealth();
  record(
    health.adapter.enabled && health.adapter.connected ? 'PASS' : 'FAIL',
    'C: adapter Redis attivo nel processo API',
    `enabled=${health.adapter.enabled} connected=${health.adapter.connected} status=${health.adapter.status}`,
  );

  try {
    await redisClient.del(`notif_count:${B.toString()}`).catch(() => {});
  } catch {}

  // ── Client "browser" connesso al processo API ─────────────────────────────
  const received = [];
  const client = ioClient(baseUrl, {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { Cookie: `token=${jwtB}` },
  });
  const clientConnected = await new Promise((resolve) => {
    const t = setTimeout(() => resolve(false), 10000);
    client.on('connect', () => {
      clearTimeout(t);
      resolve(true);
    });
    client.on('connect_error', (e) => {
      clearTimeout(t);
      log('connect_error', e?.message);
      resolve(false);
    });
  });
  client.on('newNotification', (payload) => {
    received.push(payload);
    log('client ← newNotification', JSON.stringify(payload));
  });
  record(
    clientConnected ? 'PASS' : 'FAIL',
    'C: client autenticato e connesso al processo API',
    `socketId=${client.id || 'n/d'} authCookie=jwt(userId=B)`,
  );
  if (!clientConnected) {
    client.close();
    throw new Error('client Socket.IO non connesso');
  }

  // ── Worker standalone (processo separato) ─────────────────────────────────
  if (HEARTBEAT_PATH) {
    try {
      fs.unlinkSync(HEARTBEAT_PATH);
    } catch {}
  }
  const worker = spawn(process.execPath, ['scripts/notificationWorker.js'], {
    cwd: BACKEND_DIR,
    env: { ...process.env, NODE_ENV: 'development', REDIS_DISABLED: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let workerExit = null;
  worker.stdout.on('data', (d) => log('[worker:out]', String(d).trim()));
  worker.stderr.on('data', (d) => log('[worker:err]', String(d).trim()));
  worker.on('exit', (code, signal) => {
    workerExit = { code, signal };
  });

  const readHeartbeat = () => {
    try {
      return JSON.parse(fs.readFileSync(HEARTBEAT_PATH, 'utf8'));
    } catch {
      return null;
    }
  };
  const hb = await waitFor(readHeartbeat, (v) => Boolean(v && v.mongoReady && v.redisReady), {
    timeoutMs: 25000,
    intervalMs: 400,
  });
  record(
    hb && hb.mongoReady && hb.redisReady ? 'PASS' : 'FAIL',
    'C: worker realtime avviato in processo separato',
    `workerPid=${hb?.pid} apiPid=${process.pid} distinct=${hb?.pid !== process.pid}`,
  );

  const fetchUnreadCount = async () => {
    const res = await fetch(`${baseUrl}/api/v1/notifications/unread-count`, {
      headers: { Cookie: `token=${jwtB}` },
    });
    const body = await res.json();
    return { status: res.status, count: body?.data?.count, body };
  };

  const scenarios = [
    { type: 'follow', refId: null, refModel: null },
    { type: 'like', refId: new mongoose.Types.ObjectId(), refModel: 'Post' },
    { type: 'comment', refId: new mongoose.Types.ObjectId(), refModel: 'Post' },
  ];

  try {
    for (const [index, scenario] of scenarios.entries()) {
      const before = received.length;
      const r = await createNotification(scenario.type, A, B, scenario.refId, scenario.refModel);
      log(`createNotification(${scenario.type}) → ${r === null ? 'enqueued' : 'documento'}`);

      const gotEvent = await waitFor(
        () => received.length,
        (n) => n > before,
        {
          timeoutMs: 20000,
        },
      );
      const event = received[gotEvent - 1];

      const doc = await waitFor(
        () => Notification.findOne({ recipient: B, type: scenario.type }).lean(),
        (d) => Boolean(d),
        { timeoutMs: 15000 },
      );
      const unread = await fetchUnreadCount();

      record(
        doc && String(doc.sender) === A.toString() ? 'PASS' : 'FAIL',
        `C.${index + 1} ${scenario.type}: documento persistito`,
        doc
          ? `type=${doc.type} recipient=B sender=${String(doc.sender) === A.toString() ? 'A' : '?'} ref=${doc.ref || 'null'} dedupeKey=${doc.dedupeKey}`
          : 'documento assente',
      );
      record(
        event && event.type === scenario.type && String(event.sender) === A.toString()
          ? 'PASS'
          : 'FAIL',
        `C.${index + 1} ${scenario.type}: newNotification consegnato al browser (cross-process)`,
        `received=${received.length} eventType=${event?.type} sender=${event?.sender}`,
      );
      record(
        unread.status === 200 && unread.count >= index + 1 ? 'PASS' : 'FAIL',
        `C.${index + 1} ${scenario.type}: badge unread-count coerente`,
        `httpStatus=${unread.status} count=${unread.count} (atteso >= ${index + 1})`,
      );
    }

    record(
      received.length === scenarios.length ? 'PASS' : 'FAIL',
      'C: nessun evento duplicato per interazioni distinte',
      `events=${received.length} attesi=${scenarios.length}`,
    );

    // ── Controllo consegna: persist senza emissione, poi retry ───────────────
    // Emula "processo morto dopo la persistenza, prima dell'emissione realtime":
    // la notifica esiste in DB ma nessun evento è stato consegnato. Il retry con
    // lo STESSO eventId trova `alreadyPersisted` e ritorna PRIMA dell'emissione:
    // il realtime NON è at-least-once (nessun replay). Lo stato resta però
    // recuperabile via REST (lista + badge).
    const evZ = crypto.randomUUID();
    client.close();
    await sleep(500);

    const persistedDoc = await persistAndEmitNotification({
      type: 'like',
      senderId: A,
      receiverId: B,
      eventId: evZ,
    });
    const retriedDoc = await persistAndEmitNotification({
      type: 'like',
      senderId: A,
      receiverId: B,
      eventId: evZ,
    });
    await sleep(1000);
    const docCountZ = await Notification.countDocuments({
      recipient: B,
      dedupeKey: `event:${evZ}:recipient:${B}`,
    });
    record(
      docCountZ === 1 && String(persistedDoc?._id) === String(retriedDoc?._id) ? 'PASS' : 'FAIL',
      'consegna: retry con stesso eventId → un solo documento (già persistito)',
      `documents=${docCountZ} stessoId=${String(persistedDoc?._id) === String(retriedDoc?._id)}`,
    );

    // Client ricollegato: NESSUN replay dell'evento non consegnato.
    const replayClient = ioClient(baseUrl, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { Cookie: `token=${jwtB}` },
    });
    const replayEvents = [];
    replayClient.on('newNotification', (p) => replayEvents.push(p));
    const replayConnected = await new Promise((resolve) => {
      const t = setTimeout(() => resolve(false), 8000);
      replayClient.on('connect', () => {
        clearTimeout(t);
        resolve(true);
      });
      replayClient.on('connect_error', () => {
        clearTimeout(t);
        resolve(false);
      });
    });
    await sleep(2000);
    record(
      replayConnected && replayEvents.length === 0 ? 'PASS' : 'INFO',
      'consegna: nessun replay realtime dell evento già persistito (best-effort)',
      `reconnected=${replayConnected} replayedEvents=${replayEvents.length}`,
    );

    // Recupero di stato via REST.
    const listRes = await fetch(`${baseUrl}/api/v1/notifications/`, {
      headers: { Cookie: `token=${jwtB}` },
    });
    const listBody = await listRes.json();
    const listItems = listBody?.data?.notifications || [];
    const inList = listItems.some((n) => String(n._id) === String(persistedDoc?._id));
    const unreadAfter = await fetchUnreadCount();
    record(
      listRes.status === 200 && inList ? 'PASS' : 'FAIL',
      'consegna: la notifica è recuperabile via REST (lista)',
      `httpStatus=${listRes.status} items=${listItems.length} containsLost=${inList}`,
    );
    record(
      unreadAfter.status === 200 && unreadAfter.count >= 1 ? 'PASS' : 'FAIL',
      'consegna: badge unread-count coerente dopo la persistenza',
      `httpStatus=${unreadAfter.status} count=${unreadAfter.count}`,
    );
    try {
      replayClient.close();
    } catch {}
  } finally {
    // ── Arresto controllato ────────────────────────────────────────────────
    try {
      worker.kill('SIGTERM');
      const deadline = Date.now() + 20000;
      while (Date.now() < deadline && workerExit === null) await sleep(250);
      if (workerExit === null) worker.kill('SIGKILL');
    } catch {}
    record(
      workerExit && workerExit.code === 0 ? 'PASS' : 'FAIL',
      'C: worker terminato con exit 0 (SIGTERM)',
      `exit=${JSON.stringify(workerExit)}`,
    );

    try {
      client.close();
    } catch {}
    try {
      apiIo.close();
    } catch {}
    try {
      await new Promise((resolve) => server.close(resolve));
    } catch {}
    try {
      await Notification.deleteMany({ recipient: { $in: [A, B] } });
    } catch {}
    try {
      await redisClient.quit();
    } catch {}
    try {
      await mongoose.disconnect();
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
console.log(`\n[qa-realtime] PASS=${passed} FAIL=${failed} BLOCKED=${blocked}`);

// Contratto exit code (verificabile dal processo chiamante, non dal solo testo):
//   0 = almeno un caso eseguito e tutti PASS
//   1 = uno o più FAIL
//   2 = uno o più BLOCKED, senza FAIL
//   3 = nessun caso eseguito (non deve risultare PASS)
//   4 = errore imprevisto di esecuzione
let exitCode = 0;
if (unexpectedError) {
  console.error(`[qa-realtime] ERRORE IMPREVISTO: ${unexpectedError?.stack || unexpectedError}`);
  exitCode = 4;
} else if (failed > 0) {
  exitCode = 1;
} else if (blocked > 0) {
  exitCode = 2;
} else if (passed === 0) {
  exitCode = 3;
}
process.exit(exitCode);
