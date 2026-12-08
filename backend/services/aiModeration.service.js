import crypto from 'crypto';
import logger from '../utils/logger.js';
import {
  aiModerationLatencyMs,
  aiModerationRequestsTotal,
  aiModerationErrorsTotal,
  aiModerationTimeoutsTotal,
  aiModerationBlockedTotal,
  aiModerationReviewTotal,
  aiModerationCircuitState,
} from '../utils/metrics.js';

/**
 * Client resiliente verso il servizio AI Python (cyberbullying + NSFW).
 *
 * Modalità (env AI_MODERATION_MODE):
 *  - strict   : la decisione dell'AI è bloccante. Se il servizio è offline/timeout
 *               il contenuto viene rifiutato con errore controllato.
 *  - async    : il contenuto è salvato come `hidden_pending_review` e l'analisi
 *               viene accodata; il worker aggiorna lo stato dopo l'esito.
 *  - disabled : bypass esplicito, consentito solo in development/test.
 *
 * In ogni modalità nessun contenuto utente viene scritto nei log: solo hash
 * del riferimento utente, azione, confidence e metadati.
 */

export const AI_MODERATION_MODES = Object.freeze(['strict', 'async', 'disabled']);

const STRICT = 'strict';
const ASYNC = 'async';
const DISABLED = 'disabled';

const MIN_TEXT_LENGTH = 3;
const MAX_IMAGES_PER_REQUEST = 4;

const readNumber = (env, key, fallback) => {
  const raw = env[key];
  if (raw === undefined || raw === null || String(raw).trim() === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const getAiModerationConfig = (env = process.env) => {
  const raw = String(env.AI_MODERATION_MODE ?? '')
    .trim()
    .toLowerCase();
  const declared = AI_MODERATION_MODES.includes(raw) ? raw : null;

  let mode = declared || (env.NODE_ENV === 'production' ? STRICT : DISABLED);
  if (mode === DISABLED && env.NODE_ENV === 'production') {
    logger.error(
      '[AIModeration] AI_MODERATION_MODE=disabled non è consentito in production: fallback a strict',
    );
    mode = STRICT;
  }

  return {
    mode,
    declared,
    baseUrl: String(env.PYTHON_SIDECAR_URL || 'http://localhost:5000').replace(/\/+$/, ''),
    token: env.INTERNAL_PYTHON_TOKEN || '',
    timeoutMs: Math.max(1, readNumber(env, 'AI_MODERATION_TIMEOUT_MS', 3000)),
    retries: Math.max(0, Math.floor(readNumber(env, 'AI_MODERATION_RETRIES', 2))),
    backoffMs: Math.max(0, readNumber(env, 'AI_MODERATION_BACKOFF_MS', 250)),
    failureThreshold: Math.max(1, Math.floor(readNumber(env, 'AI_MODERATION_CIRCUIT_FAILURES', 5))),
    openMs: Math.max(0, readNumber(env, 'AI_MODERATION_CIRCUIT_OPEN_MS', 30000)),
    healthCacheMs: Math.max(0, readNumber(env, 'AI_MODERATION_HEALTH_CACHE_MS', 30000)),
    textThreshold: readNumber(env, 'CYBERBULLY_THRESHOLD', 0.85),
    nsfwThreshold: readNumber(env, 'NSFW_THRESHOLD', 0.85),
  };
};

export const getAiModerationMode = (env = process.env) => getAiModerationConfig(env).mode;

// ---------------------------------------------------------------------------
// Circuit breaker (in-memory, per processo)
// ---------------------------------------------------------------------------

const circuit = { state: 'closed', failures: 0, openedAt: null };

const setCircuitGauge = (value) => {
  try {
    aiModerationCircuitState.set?.(value);
  } catch {
    // metric stub senza set(): ignorato
  }
};

export const getAiModerationCircuit = () => ({
  state: circuit.state,
  failures: circuit.failures,
  openedAt: circuit.openedAt,
});

export const resetAiModerationCircuit = () => {
  circuit.state = 'closed';
  circuit.failures = 0;
  circuit.openedAt = null;
  setCircuitGauge(0);
};

const isCircuitOpen = (config, now) => {
  if (circuit.state === 'closed') return false;
  if (circuit.state === 'open') {
    if (now - circuit.openedAt >= config.openMs) {
      circuit.state = 'half-open';
      setCircuitGauge(0.5);
      logger.warn('[AIModeration] circuit breaker in half-open: probe in corso');
      return false;
    }
    return true;
  }
  return false;
};

const recordSuccess = () => {
  if (circuit.state !== 'closed') {
    logger.info('[AIModeration] circuit breaker chiuso: servizio AI di nuovo disponibile');
  }
  circuit.state = 'closed';
  circuit.failures = 0;
  circuit.openedAt = null;
  setCircuitGauge(0);
};

const recordFailure = (config) => {
  circuit.failures += 1;
  if (circuit.failures >= config.failureThreshold && circuit.state !== 'open') {
    circuit.state = 'open';
    circuit.openedAt = Date.now();
    setCircuitGauge(1);
    logger.error('[AIModeration] circuit breaker APERTO dopo errori consecutivi', {
      failures: circuit.failures,
      openMs: config.openMs,
    });
  }
};

export const resetAiModerationState = () => {
  resetAiModerationCircuit();
  resetAiModerationHealthCache();
  disabledWarned = false;
};

// ---------------------------------------------------------------------------
// Trasporto HTTP
// ---------------------------------------------------------------------------

export class AiModerationError extends Error {
  constructor(reason, { status, retryable = true, timeout = false } = {}) {
    super(`ai_moderation_${reason}`);
    this.name = 'AiModerationError';
    this.reason = reason;
    this.status = status;
    this.retryable = retryable;
    this.timeout = timeout;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const requestWithTimeout = async (url, options, timeoutMs) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await globalThis.fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new AiModerationError('timeout', { timeout: true, retryable: false });
    }
    throw new AiModerationError('network_error', { retryable: true });
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Chiamata al sidecar con timeout configurabile e retry limitato con backoff
 * esponenziale. I timeout non vengono ritentati per non amplificare la latenza.
 */
export const callAiSidecar = async (path, payload, config = getAiModerationConfig()) => {
  const attemptsAllowed = config.retries + 1;
  let lastError = null;

  for (let attempt = 1; attempt <= attemptsAllowed; attempt += 1) {
    try {
      const response = await requestWithTimeout(
        `${config.baseUrl}${path}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(config.token ? { 'x-internal-token': config.token } : {}),
          },
          body: JSON.stringify(payload),
        },
        config.timeoutMs,
      );

      if (!response.ok) {
        const retryable = response.status >= 500 || response.status === 429;
        throw new AiModerationError(`http_${response.status}`, {
          status: response.status,
          retryable,
        });
      }

      const data = await response.json();
      return { data, attempts: attempt };
    } catch (err) {
      lastError = err instanceof AiModerationError ? err : new AiModerationError('network_error');
      if (!lastError.retryable || attempt >= attemptsAllowed) break;
      await sleep(config.backoffMs * 2 ** (attempt - 1));
    }
  }

  throw lastError;
};

// ---------------------------------------------------------------------------
// Normalizzazione verdetti
// ---------------------------------------------------------------------------

const TEXT_ACTIONS = ['allow', 'warn', 'flag', 'hide'];
const IMAGE_ACTIONS = ['allow', 'review', 'block'];

const normalizeTextVerdict = (data, latencyMs, attempts) => {
  const action = TEXT_ACTIONS.includes(data?.action)
    ? data.action
    : data?.is_hate
      ? 'flag'
      : 'allow';
  return {
    service: 'cyberbullying',
    action,
    blocked: action === 'hide',
    review: action === 'warn' || action === 'flag',
    flagged: Boolean(data?.is_hate),
    confidence: typeof data?.confidence === 'number' ? data.confidence : null,
    method: data?.method || 'unknown',
    latencyMs,
    attempts,
  };
};

const normalizeNsfwVerdict = (data, latencyMs, attempts) => {
  const action = IMAGE_ACTIONS.includes(data?.action)
    ? data.action
    : data?.is_nsfw
      ? 'review'
      : 'allow';
  return {
    service: 'nsfw',
    action,
    blocked: action === 'block',
    review: action === 'review',
    flagged: Boolean(data?.is_nsfw),
    confidence: typeof data?.confidence === 'number' ? data.confidence : null,
    method: data?.method || 'unknown',
    latencyMs,
    attempts,
  };
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const hashRef = (value) => {
  if (!value) return 'anonymous';
  const salt = process.env.LOG_IP_SALT || '';
  return crypto
    .createHash('sha256')
    .update(`${salt}:${String(value)}`)
    .digest('hex')
    .slice(0, 16);
};

let disabledWarned = false;
const warnDisabledOnce = () => {
  if (disabledWarned) return;
  disabledWarned = true;
  logger.warn(
    '[AIModeration] AI_MODERATION_MODE=disabled: moderazione AI bypassata (consentito solo in development/test)',
  );
};

const observeLatency = (service, mode, outcome, latencyMs) => {
  if (typeof latencyMs !== 'number' || latencyMs < 0) return;
  try {
    aiModerationLatencyMs.observe({ service, mode, outcome }, latencyMs);
  } catch {
    // metric stub
  }
};

const inc = (counter, labels) => {
  try {
    counter.inc(labels);
  } catch {
    // metric stub
  }
};

const baseResult = (mode) => ({
  mode,
  attempted: false,
  available: true,
  blocked: false,
  review: false,
  defer: false,
  reason: null,
  latencyMs: 0,
  verdicts: [],
});

const unavailableResult = (mode, reason, latencyMs) => ({
  mode,
  attempted: true,
  available: false,
  blocked: mode === STRICT,
  review: mode === ASYNC,
  defer: mode === ASYNC,
  reason,
  latencyMs,
  verdicts: [],
});

// ---------------------------------------------------------------------------
// API pubblica
// ---------------------------------------------------------------------------

/**
 * Valuta un contenuto applicando la modalità configurata.
 *
 * @returns {Promise<{mode:string, available:boolean, blocked:boolean,
 *   review:boolean, defer:boolean, reason:string|null, verdicts:Array}>}
 */
export const evaluateContent = async ({ text = '', imageUrls = [] } = {}, { userId } = {}) => {
  const config = getAiModerationConfig();
  const { mode } = config;
  const startedAt = Date.now();
  const userRef = hashRef(userId);

  if (mode === DISABLED) {
    warnDisabledOnce();
    inc(aiModerationRequestsTotal, { mode, result: 'skipped' });
    return { ...baseResult(mode), reason: 'disabled' };
  }

  const normalizedText = typeof text === 'string' ? text.trim() : '';
  const images = Array.isArray(imageUrls)
    ? imageUrls
        .filter((url) => typeof url === 'string' && url.length > 0)
        .slice(0, MAX_IMAGES_PER_REQUEST)
    : [];

  if (normalizedText.length < MIN_TEXT_LENGTH && images.length === 0) {
    inc(aiModerationRequestsTotal, { mode, result: 'skipped' });
    return { ...baseResult(mode), reason: 'empty_content' };
  }

  if (isCircuitOpen(config, Date.now())) {
    inc(aiModerationErrorsTotal, { service: 'ai', reason: 'circuit_open' });
    inc(aiModerationRequestsTotal, { mode, result: 'circuit_open' });
    logger.warn('[AIModeration] circuito aperto: applico il fallback della modalità', {
      mode,
      user: userRef,
    });
    return unavailableResult(mode, 'circuit_open', Date.now() - startedAt);
  }

  const verdicts = [];
  let failure = null;

  try {
    if (normalizedText.length >= MIN_TEXT_LENGTH) {
      const textStartedAt = Date.now();
      const { data, attempts } = await callAiSidecar(
        '/ai/cyberbullying',
        { text: normalizedText, user_id: userRef, threshold: config.textThreshold },
        config,
      );
      const verdict = normalizeTextVerdict(data, Date.now() - textStartedAt, attempts);
      verdicts.push(verdict);
      observeLatency('cyberbullying', mode, verdict.action, verdict.latencyMs);
    }

    for (const imageUrl of images) {
      const imageStartedAt = Date.now();
      const { data, attempts } = await callAiSidecar(
        '/ai/nsfw/check-url',
        { image_url: imageUrl, user_id: userRef, threshold: config.nsfwThreshold },
        config,
      );
      const verdict = normalizeNsfwVerdict(data, Date.now() - imageStartedAt, attempts);
      verdicts.push(verdict);
      observeLatency('nsfw', mode, verdict.action, verdict.latencyMs);
    }
  } catch (err) {
    failure = err instanceof AiModerationError ? err : new AiModerationError('unknown');
  }

  const latencyMs = Date.now() - startedAt;

  if (failure) {
    const reason = failure.timeout ? 'timeout' : failure.reason || 'error';
    if (failure.timeout) inc(aiModerationTimeoutsTotal, { service: 'ai' });
    inc(aiModerationErrorsTotal, { service: 'ai', reason });
    recordFailure(config);
    logger.warn('[AIModeration] servizio AI non disponibile', {
      mode,
      user: userRef,
      reason,
      consecutiveFailures: circuit.failures,
    });
    inc(aiModerationRequestsTotal, { mode, result: 'error' });
    return unavailableResult(mode, reason, latencyMs);
  }

  recordSuccess();

  const blocked = verdicts.some((verdict) => verdict.blocked);
  const needsReview = blocked || verdicts.some((verdict) => verdict.review);

  if (blocked) inc(aiModerationBlockedTotal, { mode });
  if (mode === ASYNC || needsReview) inc(aiModerationReviewTotal, { mode });
  inc(aiModerationRequestsTotal, {
    mode,
    result: blocked ? 'blocked' : needsReview ? 'review' : 'allowed',
  });

  if (blocked || needsReview) {
    logger.warn('[AIModeration] contenuto segnalato dall’AI', {
      mode,
      user: userRef,
      verdicts: verdicts.map((verdict) => ({
        service: verdict.service,
        action: verdict.action,
        confidence: verdict.confidence,
      })),
    });
  }

  return {
    mode,
    attempted: true,
    available: true,
    blocked: mode === STRICT ? blocked : false,
    review: mode === ASYNC ? true : needsReview,
    defer: mode === ASYNC,
    reason: null,
    latencyMs,
    verdicts,
  };
};

/** Analisi testuale diretta (usata dal worker async). Lancia in caso di errore. */
export const moderateTextWithAi = async (text) => {
  const config = getAiModerationConfig();
  const startedAt = Date.now();
  const { data, attempts } = await callAiSidecar(
    '/ai/cyberbullying',
    { text: String(text || ''), threshold: config.textThreshold },
    config,
  );
  return normalizeTextVerdict(data, Date.now() - startedAt, attempts);
};

/** Analisi NSFW diretta (usata dal worker async). Lancia in caso di errore. */
export const moderateImageWithAi = async (imageUrl) => {
  const config = getAiModerationConfig();
  const startedAt = Date.now();
  const { data, attempts } = await callAiSidecar(
    '/ai/nsfw/check-url',
    { image_url: String(imageUrl || ''), threshold: config.nsfwThreshold },
    config,
  );
  return normalizeNsfwVerdict(data, Date.now() - startedAt, attempts);
};

// ---------------------------------------------------------------------------
// Healthcheck del servizio Python
// ---------------------------------------------------------------------------

let healthCache = { at: 0, value: null };

export const resetAiModerationHealthCache = () => {
  healthCache = { at: 0, value: null };
};

export const checkAiModerationHealth = async ({ force = false } = {}) => {
  const config = getAiModerationConfig();
  const now = Date.now();

  if (!force && healthCache.value && now - healthCache.at < config.healthCacheMs) {
    return healthCache.value;
  }

  let value;
  if (config.mode === DISABLED) {
    value = {
      status: 'disabled',
      mode: config.mode,
      latencyMs: 0,
      circuit: getAiModerationCircuit(),
    };
  } else {
    const startedAt = Date.now();
    try {
      const response = await requestWithTimeout(
        `${config.baseUrl}/ai/health`,
        { method: 'GET' },
        Math.min(config.timeoutMs, 2000),
      );
      if (!response.ok)
        throw new AiModerationError(`http_${response.status}`, { retryable: false });
      const data = await response.json().catch(() => ({}));
      value = {
        status: 'ok',
        mode: config.mode,
        latencyMs: Date.now() - startedAt,
        model: data?.model_type || data?.active_detector || null,
        circuit: getAiModerationCircuit(),
      };
    } catch (err) {
      const reason = err?.timeout ? 'timeout' : err?.reason || 'error';
      value = {
        status: 'error',
        mode: config.mode,
        latencyMs: Date.now() - startedAt,
        reason,
        circuit: getAiModerationCircuit(),
      };
    }
  }

  healthCache = { at: now, value };
  return value;
};

export default {
  AI_MODERATION_MODES,
  AiModerationError,
  callAiSidecar,
  checkAiModerationHealth,
  evaluateContent,
  getAiModerationCircuit,
  getAiModerationConfig,
  getAiModerationMode,
  moderateImageWithAi,
  moderateTextWithAi,
  resetAiModerationCircuit,
  resetAiModerationHealthCache,
  resetAiModerationState,
};
