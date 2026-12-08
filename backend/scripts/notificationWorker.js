/**
 * Bootstrap standalone del worker notifiche (processo separato dal processo API).
 *
 * Ordine obbligatorio — i moduli applicativi leggono `process.env` a tempo di
 * valutazione, quindi la configurazione deve essere caricata e validata PRIMA
 * di importarli:
 *   1. .env + validateEnv()
 *   2. connessione MongoDB (con timeout esplicito)
 *   3. emitter Socket.IO + adapter Redis (consegna realtime cross-process)
 *   4. solo allora avvio del consumo dei job BullMQ
 *
 * Ogni errore nei passi 1-3 termina il processo con exit code != 0 senza aver
 * consumato alcun job (nessun job marcato come completato senza persistenza).
 *
 * Arresto: SIGTERM/SIGINT → stop del consumo e chiusura di worker BullMQ,
 * emitter Socket.IO/adapter, client Redis e MongoDB entro
 * WORKER_SHUTDOWN_TIMEOUT_MS (default 15000 ms); oltre il timeout il processo
 * esce con code 1.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { resolveHeartbeatPath, writeHeartbeatFile } from '../utils/workerHeartbeat.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const WORKER_NAME = 'notification-worker';
const STARTUP_TIMEOUT_MS = Number(process.env.WORKER_STARTUP_TIMEOUT_MS || 30000);
const SHUTDOWN_TIMEOUT_MS = Number(process.env.WORKER_SHUTDOWN_TIMEOUT_MS || 15000);
const HEARTBEAT_INTERVAL_MS = Number(process.env.WORKER_HEARTBEAT_INTERVAL_MS || 10000);

let logger = console;
let notificationWorker = null;
let mongooseRef = null;
let redisClientRef = null;
let heartbeatTimer = null;
let lastJobAt = null;
let shuttingDown = false;

function log(level, message, meta) {
  const line = `[${WORKER_NAME}] ${message}`;
  try {
    if (logger && typeof logger[level] === 'function') {
      if (meta === undefined) logger[level](line);
      else logger[level](line, meta);
      return;
    }
  } catch {}
  const rendered = meta ? `${line} ${JSON.stringify(meta)}` : line;
  if (level === 'error' || level === 'warn') console.error(rendered);
  else console.log(rendered);
}

function fatal(message, error) {
  log('error', message, error ? { error: error?.message || String(error) } : undefined);
  process.exit(1);
}

function withTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} non completata entro ${ms} ms`)), ms);
    timer.unref?.();
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function writeHeartbeat() {
  let redisReady = false;
  try {
    if (redisClientRef?.isReady && typeof redisClientRef.ping === 'function') {
      redisReady = (await redisClientRef.ping()) === 'PONG';
    }
  } catch {}

  const state = {
    ts: Date.now(),
    pid: process.pid,
    name: WORKER_NAME,
    nodeEnv: process.env.NODE_ENV || null,
    mongoReady: mongooseRef?.connection?.readyState === 1,
    redisReady,
    workerClosing: Boolean(notificationWorker?.closing),
    lastJobAt,
    shuttingDown,
  };

  // Percorso risolto a runtime (dopo il caricamento di .env) e condiviso col
  // lettore `scripts/notificationWorkerHealth.js` tramite lo stesso modulo.
  const heartbeatPath = resolveHeartbeatPath();

  try {
    // Scrittura atomica: temporaneo esclusivo nella stessa directory + rename.
    writeHeartbeatFile(heartbeatPath, state);
  } catch (error) {
    log('warn', `heartbeat non scritto su ${heartbeatPath}`, {
      error: error?.message || String(error),
    });
  }
}

async function boot() {
  // 1) Configurazione -------------------------------------------------------
  const dotenv = (await import('dotenv')).default;
  dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

  try {
    const { default: validateEnv } = await import('../utils/envValidator.js');
    // `loadFromFiles: false` → il worker valida ESATTAMENTE l'ambiente con cui
    // è stato avviato (variabili del processo + .env caricato sopra).
    // Motivo: `validateEnv()` di default importa in `process.env` anche i file
    // `.env.*` trovati nel repo; quei moduli vengono letti più tardi dai
    // moduli importati in seguito (es. `config/redis.js`), alterandone la
    // configurazione. In produzione l'immagine backend non contiene file
    // `.env.*`, quindi questo è lo stesso comportamento dell'API.
    validateEnv(process.env, { loadFromFiles: false });
  } catch (error) {
    fatal('configurazione ambiente non valida', error);
  }

  try {
    const loggerModule = await import('../utils/logger.js');
    if (loggerModule?.default) logger = loggerModule.default;
  } catch {}

  const nodeEnv = String(process.env.NODE_ENV || '')
    .trim()
    .toLowerCase();
  const redisDisabled =
    nodeEnv === 'test' || String(process.env.REDIS_DISABLED || '').toLowerCase() === 'true';
  if (redisDisabled) {
    fatal(
      'Redis disabilitato (NODE_ENV=test o REDIS_DISABLED=true): il worker notifiche richiede Redis attivo',
    );
  }

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) fatal('MONGO_URI non impostata');

  // 2) MongoDB --------------------------------------------------------------
  const mongoose = (await import('mongoose')).default;
  mongooseRef = mongoose;
  const serverSelectionTimeoutMS = Math.min(
    Number(process.env.WORKER_MONGO_SELECTION_TIMEOUT_MS || 10000),
    STARTUP_TIMEOUT_MS,
  );

  try {
    await withTimeout(
      mongoose.connect(mongoUri, { serverSelectionTimeoutMS }),
      STARTUP_TIMEOUT_MS,
      'connessione MongoDB',
    );
  } catch (error) {
    fatal('MongoDB non disponibile: nessun job verrà consumato', error);
  }
  log('info', `MongoDB connesso (db=${mongoose.connection.name})`);

  try {
    const redisModule = await import('../config/redis.js');
    redisClientRef = redisModule.default;
  } catch (error) {
    fatal('inizializzazione client Redis fallita', error);
  }

  // 3) Realtime cross-process ----------------------------------------------
  let socketHealth = null;
  try {
    const socketModule = await import('../socket/index.js');
    await withTimeout(
      socketModule.initSocketEmitter(),
      STARTUP_TIMEOUT_MS,
      'inizializzazione emitter Socket.IO',
    );
    socketHealth = socketModule.getSocketHealth();
  } catch (error) {
    fatal('emitter Socket.IO non inizializzato', error);
  }

  if (!socketHealth?.adapter?.enabled) {
    fatal(
      "adapter Redis Socket.IO non abilitato: senza di esso il worker non può consegnare gli eventi realtime ai browser connessi all'API. Impostare REDIS_SOCKET_ADAPTER=true (o REDIS_URL)",
    );
  }
  if (!socketHealth.adapter.connected) {
    log('warn', 'adapter Redis Socket.IO non ancora connesso: riconnessione automatica in corso', {
      status: socketHealth.adapter.status,
      lastError: socketHealth.adapter.lastError,
    });
  }

  // 4) Consumo dei job ------------------------------------------------------
  try {
    const queueModule = await import('../queues/notificationWorker.js');
    notificationWorker = queueModule.notificationWorker;
  } catch (error) {
    fatal('avvio del worker BullMQ fallito', error);
  }

  if (!notificationWorker) {
    fatal('worker BullMQ non creato: verificare REDIS_HOST/REDIS_PORT/REDIS_PASSWORD');
  }

  notificationWorker.on('active', (job) => {
    lastJobAt = Date.now();
    log('info', `job ${job?.id} in lavorazione`);
  });
  notificationWorker.on('completed', (job) => {
    log('info', `job ${job?.id} completato`);
  });
  notificationWorker.on('error', (error) => {
    log('error', 'errore worker BullMQ', { error: error?.message || String(error) });
  });

  await writeHeartbeat();
  heartbeatTimer = setInterval(() => {
    void writeHeartbeat();
  }, HEARTBEAT_INTERVAL_MS);

  log(
    'info',
    `pronto pid=${process.pid} queue=notifications adapter=${socketHealth.adapter.status}`,
  );
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  log('info', `ricevuto ${signal}: arresto controllato (timeout ${SHUTDOWN_TIMEOUT_MS} ms)`);

  const forceTimer = setTimeout(() => {
    log('error', `arresto non completato entro ${SHUTDOWN_TIMEOUT_MS} ms: uscita forzata`);
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);

  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  await writeHeartbeat();

  try {
    if (notificationWorker) {
      await notificationWorker.close();
      log('info', 'consumo interrotto e worker BullMQ chiuso');
    }
  } catch (error) {
    log('warn', 'chiusura worker BullMQ con errori', { error: error?.message || String(error) });
  }

  try {
    const socketModule = await import('../socket/index.js');
    await socketModule.closeSocketEmitter();
    log('info', 'emitter Socket.IO e adapter Redis chiusi');
  } catch (error) {
    log('warn', 'chiusura emitter Socket.IO con errori', {
      error: error?.message || String(error),
    });
  }

  try {
    if (redisClientRef && typeof redisClientRef.quit === 'function' && redisClientRef.isOpen) {
      await redisClientRef.quit();
      log('info', 'client Redis chiuso');
    }
  } catch (error) {
    log('warn', 'chiusura client Redis con errori', { error: error?.message || String(error) });
  }

  try {
    if (mongooseRef) {
      await mongooseRef.connection.close(false);
      log('info', 'MongoDB chiuso');
    }
  } catch (error) {
    log('warn', 'chiusura MongoDB con errori', { error: error?.message || String(error) });
  }

  clearTimeout(forceTimer);
  log('info', 'arresto completato');
  process.exit(0);
}

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('unhandledRejection', (reason) => {
  log('error', 'unhandledRejection', { error: reason?.message || String(reason) });
});

await boot();
