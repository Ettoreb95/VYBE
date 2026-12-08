import { createClient } from 'redis';
import logger from '../utils/logger.js';

const useTls = String(process.env.REDIS_TLS || '').toLowerCase() === 'true';
const redisPassword = process.env.REDIS_PASSWORD || undefined;

if (process.env.NODE_ENV === 'production' && !redisPassword) {
  logger.error('[Redis] REDIS_PASSWORD non definita in production');
  throw new Error('REDIS_PASSWORD must be set in production');
}

// Valida le configurazioni numeriche: un valore non valido (NaN, 0, negativo)
// ricade sul default invece di produrre attese degenerate (timeout 0 = sempre
// timeout, NaN = nessun timeout effettivo).
function positiveInt(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

// Attesa massima per una singola operazione Redis. Oltre questa soglia
// l'operazione è "non disponibile": evita che la offline-queue di node-redis
// (comandi accodati durante un outage) tenga appesa la richiesta HTTP.
const REDIS_OP_TIMEOUT_MS = positiveInt(process.env.REDIS_OP_TIMEOUT_MS, 500);
// SCAN/KEYS di invalidazione possono essere legittimamente più lenti di un GET.
export const REDIS_SCAN_TIMEOUT_MS = positiveInt(process.env.REDIS_SCAN_TIMEOUT_MS, 1500);
// Soglia di throttling dei warning: durante un outage non si vuole una riga per richiesta.
const REDIS_WARN_THROTTLE_MS = positiveInt(process.env.REDIS_WARN_THROTTLE_MS, 30000);
// Limite esplicito della coda interna dei comandi del client condiviso. Senza
// limite, i comandi inviati nella finestra "isReady true → connessione caduta"
// restano accodati (offline-queue) e possono accumularsi senza controllo.
// Superata la soglia node-redis rigetta il comando ("The queue is full"), che il
// wrapper traduce in { ok:false, reason:'error' }: nessun accumulo illimitato.
//
// FLOOR: la stessa coda ospita anche l'handshake di connessione (HELLO/AUTH...).
// Un valore troppo basso la fa fallire in fase di connect e può far crashare il
// processo: si impone un minimo prudenziale.
const REDIS_COMMANDS_QUEUE_MIN = 100;
const REDIS_COMMANDS_QUEUE_MAX_LENGTH = Math.max(
  REDIS_COMMANDS_QUEUE_MIN,
  positiveInt(process.env.REDIS_COMMANDS_QUEUE_MAX_LENGTH, 1000),
);

const shouldMock =
  process.env.NODE_ENV === 'test' || String(process.env.REDIS_DISABLED).toLowerCase() === 'true';

let client;

if (shouldMock) {
  client = {
    // Minimal interface used by our code and rate-limit-redis
    get: async () => null,
    set: async () => 'OK',
    setEx: async () => 'OK',
    del: async () => 1,
    connect: async () => {},
    on: () => {},
    scanIterator: async function* () {},
    sendCommand: async (args = []) => {
      const cmd = String(args?.[0] || '').toUpperCase();
      const sub = String(args?.[1] || '').toUpperCase();
      if (cmd === 'SCAN') return ['0', []];
      if (cmd === 'SCRIPT' && sub === 'LOAD') return 'mocksha';
      if (cmd === 'EVALSHA') return [1, 15 * 60 * 1000];
      return 'OK';
    },
    isOpen: true,
    isReady: true,
  };
  logger.warn('[Redis] Mock client attivo (TEST/REDIS_DISABLED)');
} else if (process.env.REDIS_SENTINEL_HOSTS) {
  const endpoints = process.env.REDIS_SENTINEL_HOSTS.split(',')
    .map((h) => h.trim())
    .filter(Boolean)
    .map((h) => {
      const [host, portStr] = h.split(':');
      return { host, port: parseInt(portStr || '26379', 10) };
    });
  const name = process.env.REDIS_SENTINEL_NAME || 'mymaster';
  client = createClient({
    sentinel: {
      endpoints,
      name,
    },
    password: redisPassword,
    commandsQueueMaxLength: REDIS_COMMANDS_QUEUE_MAX_LENGTH,
  });
  logger.info(`[Redis] configurato per Sentinel (${name}) con ${endpoints.length} endpoint`);
} else {
  client = createClient({
    socket: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      tls: useTls ? {} : undefined,
    },
    password: redisPassword,
    // Limita le operazioni pendenti accumulate durante un outage (vedi sopra).
    commandsQueueMaxLength: REDIS_COMMANDS_QUEUE_MAX_LENGTH,
  });
}

client.on?.('error', (err) => {
  logger.warn(`[Redis] connection error: ${err.message}`);
});

client.on?.('connect', () => {
  logger.info('[Redis] connected');
});

// Connessione lazy — non blocca il boot se Redis non è disponibile
if (!shouldMock) {
  client.connect().catch((err) => {
    logger.warn(`[Redis] failed to connect at startup: ${err.message}`);
  });
}

/** Indica se il client condiviso è pronto a servire comandi senza accodarli. */
export function isRedisReady() {
  return Boolean(client?.isReady);
}

/** Errore tipizzato per "stato Redis non verificabile". */
export class RedisUnavailableError extends Error {
  constructor(reason = 'unavailable', cause) {
    super(`Redis ${reason}`);
    this.name = 'RedisUnavailableError';
    this.code = 'SERVICE_UNAVAILABLE';
    this.reason = reason;
    if (cause) this.cause = cause;
  }
}

// Throttle dei warning (per-label): durante un outage si evita una riga di log
// per richiesta, ma si mantiene visibilità per ciascun tipo di operazione
// (un singolo bucket globale nasconderebbe le label diverse tra loro).
const lastUnavailableWarnAt = new Map();
function warnUnavailable(reason, label) {
  const now = Date.now();
  const last = lastUnavailableWarnAt.get(label) || 0;
  if (now - last < REDIS_WARN_THROTTLE_MS) return;
  lastUnavailableWarnAt.set(label, now);
  try {
    logger.warn('[Redis] operazione non disponibile', { reason, label });
  } catch {}
}

/**
 * Esegue `operation(client)` con ATTESA LIMITATA del chiamante.
 * Ritorna `{ ok: true, value }` oppure `{ ok: false, reason }` con
 * reason ∈ 'not-ready' | 'timeout' | 'error'.
 *
 * SEMANTICA (da non confondere):
 * - `Promise.race` limita SOLO l'attesa del chiamante: NON annulla e NON
 *   cancella il comando. node-redis non espone un annullamento del comando.
 * - `pending.catch` collega un gestore alla promise pendente per evitare un
 *   unhandledRejection quando il comando termina DOPO il timeout. NON interrompe
 *   né cancella l'operazione già inviata.
 * - `isReady` è un controllo best-effort PRIMA dell'invio: non elimina la race
 *   tra il controllo e l'invio (la connessione può cadere subito dopo).
 *
 * ESITO INCERTO: dopo un timeout il comando può (a) non essere mai stato
 * inviato, (b) essere stato inviato e non applicato, (c) essere stato applicato
 * con esito perso. In tutti i casi l'esito è "non verificabile": il chiamante
 * NON deve dedurne successo/fallimento né ritentare automaticamente operazioni
 * non idempotenti.
 *
 * Il chiamante applica la propria policy: miss controllato per la cache,
 * errore controllato (503) per i requisiti obbligatori (revoca token).
 */
export async function execRedis(operation, { timeoutMs = REDIS_OP_TIMEOUT_MS, label = 'op' } = {}) {
  if (!client?.isReady) return { ok: false, reason: 'not-ready' };

  const budget = positiveInt(timeoutMs, REDIS_OP_TIMEOUT_MS);

  let pending;
  try {
    pending = Promise.resolve(operation(client));
  } catch (error) {
    warnUnavailable('error', label);
    return { ok: false, reason: 'error', error };
  }
  // Collega SUBITO il gestore di rigetto: se il comando termina (con errore)
  // dopo il timeout, la promise risulta già "handled" → nessun unhandledRejection.
  pending.catch(() => {});

  let timer;
  try {
    const outcome = await Promise.race([
      pending.then(
        (value) => ({ ok: true, value }),
        (error) => ({ ok: false, reason: 'error', error }),
      ),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve({ ok: false, reason: 'timeout' }), budget);
        timer.unref?.();
      }),
    ]);
    if (!outcome.ok) warnUnavailable(outcome.reason, label);
    return outcome;
  } finally {
    // Il timer viene sempre ripulito, anche se la race terminasse in modo anomalo.
    clearTimeout(timer);
  }
}

/**
 * Lettura che FALLISCE (throw RedisUnavailableError) se il valore non è
 * verificabile. Da usare per i requisiti di sicurezza: "non disponibile"
 * non deve mai diventare un'autorizzazione implicita.
 */
export async function getOrThrow(key, { timeoutMs } = {}) {
  const r = await execRedis((c) => c.get(key), { timeoutMs, label: 'getOrThrow' });
  if (!r.ok) throw new RedisUnavailableError(r.reason, r.error);
  return r.value;
}

export const cache = {
  get: async (key) => {
    const r = await execRedis((c) => c.get(key), { label: 'cache.get' });
    if (!r.ok || !r.value) return null;
    try {
      return JSON.parse(r.value);
    } catch {
      return null;
    }
  },
  set: async (key, value, ttlSeconds = 60) => {
    await execRedis((c) => c.setEx(key, ttlSeconds, JSON.stringify(value)), { label: 'cache.set' });
  },
  del: async (key) => {
    await execRedis((c) => c.del(key), { label: 'cache.del' });
  },
};

// Helper a basso livello (opzionali): ritornano null/no-op se Redis non è
// disponibile. Per i requisiti obbligatori usare getOrThrow/execRedis.
export async function get(key) {
  const r = await execRedis((c) => c.get(key), { label: 'get' });
  return r.ok ? r.value : null;
}

export async function setex(key, ttlSeconds, value) {
  await execRedis((c) => c.setEx(key, ttlSeconds, value), { label: 'setex' });
}

export async function del(key) {
  await execRedis((c) => c.del(key), { label: 'del' });
}

export default client;
export const redisConnection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: redisPassword,
  tls: useTls ? {} : undefined,
};
