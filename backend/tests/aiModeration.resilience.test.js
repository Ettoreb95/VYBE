import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

import { aiModeratorMiddleware } from '../middlewares/aiModerator.js';
import {
  evaluateContent,
  getAiModerationCircuit,
  getAiModerationConfig,
  resetAiModerationState,
} from '../services/aiModeration.service.js';

const MANAGED_ENV_KEYS = [
  'NODE_ENV',
  'AI_MODERATION_MODE',
  'AI_MODERATION_TIMEOUT_MS',
  'AI_MODERATION_RETRIES',
  'AI_MODERATION_BACKOFF_MS',
  'AI_MODERATION_CIRCUIT_FAILURES',
  'AI_MODERATION_CIRCUIT_OPEN_MS',
  'AI_MODERATION_HEALTH_CACHE_MS',
  'CYBERBULLY_THRESHOLD',
  'NSFW_THRESHOLD',
  'PYTHON_SIDECAR_URL',
  'INTERNAL_PYTHON_TOKEN',
];

const originalEnv = new Map();
const originalFetch = globalThis.fetch;

const TEXT = 'testo-sensibile-xyz contenuto utente';

/** Esegue il middleware con req/res finti e ritorna l'esito. */
const runMiddleware = (middleware, req = {}) =>
  new Promise((resolve) => {
    const res = {
      statusCode: 200,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        resolve({ responded: true, status: this.statusCode, body: payload, req });
        return this;
      },
    };
    Promise.resolve(
      middleware(req, res, () => resolve({ responded: false, nextCalled: true, req })),
    )
      .then((result) => {
        if (result === undefined) return;
      })
      .catch((err) => resolve({ responded: false, nextCalled: false, error: err, req }));
  });

const jsonResponse = (data, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
});

const allowVerdict = { is_hate: false, confidence: 0.01, action: 'allow', method: 'bert_model' };
const hateVerdict = { is_hate: true, confidence: 0.93, action: 'hide', method: 'bert_model' };

beforeEach(() => {
  resetAiModerationState();
  MANAGED_ENV_KEYS.forEach((key) => originalEnv.set(key, process.env[key]));
  process.env.AI_MODERATION_RETRIES = '0';
  process.env.AI_MODERATION_BACKOFF_MS = '1';
});

afterEach(() => {
  resetAiModerationState();
  globalThis.fetch = originalFetch;
  MANAGED_ENV_KEYS.forEach((key) => {
    const value = originalEnv.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  });
  originalEnv.clear();
  jest.restoreAllMocks();
});

describe('AI moderation — risoluzione della modalità', () => {
  it('in test/development il default è disabled, in production è strict', () => {
    delete process.env.AI_MODERATION_MODE;

    process.env.NODE_ENV = 'test';
    expect(getAiModerationConfig().mode).toBe('disabled');

    process.env.NODE_ENV = 'production';
    expect(getAiModerationConfig().mode).toBe('strict');
  });

  it('ignora AI_MODERATION_MODE=disabled in production e degrada a strict', () => {
    process.env.NODE_ENV = 'production';
    process.env.AI_MODERATION_MODE = 'disabled';
    expect(getAiModerationConfig().mode).toBe('strict');
  });

  it('rispetta una modalità esplicita e le soglie configurabili', () => {
    process.env.NODE_ENV = 'development';
    process.env.AI_MODERATION_MODE = 'async';
    process.env.CYBERBULLY_THRESHOLD = '0.7';
    process.env.NSFW_THRESHOLD = '0.9';

    const config = getAiModerationConfig();
    expect(config.mode).toBe('async');
    expect(config.textThreshold).toBe(0.7);
    expect(config.nsfwThreshold).toBe(0.9);
  });

  it('in disabled bypassa la moderazione senza chiamare il servizio AI', async () => {
    process.env.AI_MODERATION_MODE = 'disabled';
    const fetchMock = jest.fn(() => Promise.reject(new Error('non deve essere chiamato')));
    globalThis.fetch = fetchMock;

    const outcome = await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(outcome.responded).toBe(false);
    expect(outcome.nextCalled).toBe(true);
    expect(outcome.req.aiModeration.mode).toBe('disabled');
    expect(outcome.req.aiModeration.blocked).toBe(false);
  });
});

describe('AI moderation — AI offline', () => {
  it('strict: blocca il contenuto con errore controllato (503)', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError('fetch failed')));

    const outcome = await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    expect(outcome.responded).toBe(true);
    expect(outcome.status).toBe(503);
    expect(outcome.body.code).toBe('AI_MODERATION_UNAVAILABLE');
    expect(outcome.body.success).toBe(false);
  });

  it('async: salva il contenuto come pending/review senza bloccare', async () => {
    process.env.AI_MODERATION_MODE = 'async';
    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError('fetch failed')));

    const outcome = await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    expect(outcome.responded).toBe(false);
    expect(outcome.nextCalled).toBe(true);
    expect(outcome.req.aiModeration.defer).toBe(true);
    expect(outcome.req.aiModeration.review).toBe(true);
    expect(outcome.req.aiModeration.blocked).toBe(false);
    expect(outcome.req.aiModeration.available).toBe(false);
  });

  it('async: anche con il servizio sano il contenuto resta in review', async () => {
    process.env.AI_MODERATION_MODE = 'async';
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(allowVerdict)));

    const verdict = await evaluateContent({ text: TEXT });

    expect(verdict.defer).toBe(true);
    expect(verdict.review).toBe(true);
    expect(verdict.blocked).toBe(false);
    expect(verdict.available).toBe(true);
  });
});

describe('AI moderation — timeout', () => {
  it('strict: il timeout produce un blocco controllato senza crash', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    process.env.AI_MODERATION_TIMEOUT_MS = '20';
    globalThis.fetch = jest.fn(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener('abort', () => {
            const err = new Error('The operation was aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    );

    const outcome = await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    expect(outcome.responded).toBe(true);
    expect(outcome.status).toBe(503);
    expect(outcome.body.code).toBe('AI_MODERATION_UNAVAILABLE');
  });

  it('il timeout non viene ritentato (nessuna moltiplicazione della latenza)', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    process.env.AI_MODERATION_RETRIES = '3';
    process.env.AI_MODERATION_TIMEOUT_MS = '20';
    const fetchMock = jest.fn(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener('abort', () => {
            const err = new Error('The operation was aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    );
    globalThis.fetch = fetchMock;

    await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('AI moderation — retry con backoff', () => {
  it('ritenta gli errori 5xx fino a AI_MODERATION_RETRIES', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    process.env.AI_MODERATION_RETRIES = '2';
    process.env.AI_MODERATION_BACKOFF_MS = '1';
    const fetchMock = jest.fn(() => Promise.resolve(jsonResponse({}, 500)));
    globalThis.fetch = fetchMock;

    const outcome = await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(outcome.status).toBe(503);
  });

  it('non ritenta gli errori 4xx (non transitori)', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    process.env.AI_MODERATION_RETRIES = '3';
    const fetchMock = jest.fn(() => Promise.resolve(jsonResponse({ error: 'bad request' }, 400)));
    globalThis.fetch = fetchMock;

    await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('AI moderation — circuit breaker', () => {
  it('dopo N errori consecutivi apre il circuito e applica il fallback della modalità', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    process.env.AI_MODERATION_RETRIES = '0';
    process.env.AI_MODERATION_CIRCUIT_FAILURES = '3';
    process.env.AI_MODERATION_CIRCUIT_OPEN_MS = '60000';
    const fetchMock = jest.fn(() => Promise.reject(new TypeError('fetch failed')));
    globalThis.fetch = fetchMock;

    for (let i = 0; i < 3; i += 1) {
      await runMiddleware(aiModeratorMiddleware, { body: { content: `${TEXT} ${i}` } });
    }

    expect(getAiModerationCircuit().state).toBe('open');
    const callsWhenOpen = fetchMock.mock.calls.length;

    const outcome = await runMiddleware(aiModeratorMiddleware, {
      body: { content: `${TEXT} open` },
    });

    expect(fetchMock.mock.calls.length).toBe(callsWhenOpen);
    expect(outcome.status).toBe(503);
    expect(outcome.body.code).toBe('AI_MODERATION_UNAVAILABLE');
  });

  it('con circuito aperto la modalità async continua a mettere in review', async () => {
    process.env.AI_MODERATION_MODE = 'async';
    process.env.AI_MODERATION_RETRIES = '0';
    process.env.AI_MODERATION_CIRCUIT_FAILURES = '2';
    process.env.AI_MODERATION_CIRCUIT_OPEN_MS = '60000';
    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError('fetch failed')));

    await runMiddleware(aiModeratorMiddleware, { body: { content: `${TEXT} 1` } });
    await runMiddleware(aiModeratorMiddleware, { body: { content: `${TEXT} 2` } });
    expect(getAiModerationCircuit().state).toBe('open');

    const outcome = await runMiddleware(aiModeratorMiddleware, { body: { content: `${TEXT} 3` } });

    expect(outcome.responded).toBe(false);
    expect(outcome.req.aiModeration.defer).toBe(true);
    expect(outcome.req.aiModeration.reason).toBe('circuit_open');
  });

  it('chiude il circuito quando il servizio torna disponibile', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    process.env.AI_MODERATION_RETRIES = '0';
    process.env.AI_MODERATION_CIRCUIT_FAILURES = '2';
    process.env.AI_MODERATION_CIRCUIT_OPEN_MS = '0';

    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError('fetch failed')));
    await runMiddleware(aiModeratorMiddleware, { body: { content: `${TEXT} 1` } });
    await runMiddleware(aiModeratorMiddleware, { body: { content: `${TEXT} 2` } });
    expect(getAiModerationCircuit().state).toBe('open');

    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(allowVerdict)));
    const outcome = await runMiddleware(aiModeratorMiddleware, { body: { content: `${TEXT} 3` } });

    expect(getAiModerationCircuit().state).toBe('closed');
    expect(outcome.responded).toBe(false);
  });
});

describe('AI moderation — AI online (comportamento invariato)', () => {
  it('strict: contenuto pulito → passa senza risposta di blocco', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(allowVerdict)));

    const outcome = await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    expect(outcome.responded).toBe(false);
    expect(outcome.nextCalled).toBe(true);
    expect(outcome.req.aiModeration.blocked).toBe(false);
    expect(outcome.req.aiModeration.review).toBe(false);
  });

  it('strict: contenuto segnalato → 422 AI_MODERATION_BLOCKED', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(hateVerdict)));

    const outcome = await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    expect(outcome.responded).toBe(true);
    expect(outcome.status).toBe(422);
    expect(outcome.body.code).toBe('AI_MODERATION_BLOCKED');
  });

  it('invia la soglia configurata e il token interno al servizio Python', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    process.env.CYBERBULLY_THRESHOLD = '0.66';
    process.env.INTERNAL_PYTHON_TOKEN = 'token-di-prova';
    const fetchMock = jest.fn(() => Promise.resolve(jsonResponse(allowVerdict)));
    globalThis.fetch = fetchMock;

    await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    const [, options] = fetchMock.mock.calls[0];
    expect(JSON.parse(options.body).threshold).toBe(0.66);
    expect(options.headers['x-internal-token']).toBe('token-di-prova');
  });

  it('omette il token interno quando non configurato', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    delete process.env.INTERNAL_PYTHON_TOKEN;
    const fetchMock = jest.fn(() => Promise.resolve(jsonResponse(allowVerdict)));
    globalThis.fetch = fetchMock;

    await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    const [, options] = fetchMock.mock.calls[0];
    expect(options.headers['x-internal-token']).toBeUndefined();
  });

  it('non interroga il servizio per contenuti troppo corti', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    const fetchMock = jest.fn(() => Promise.resolve(jsonResponse(allowVerdict)));
    globalThis.fetch = fetchMock;

    const outcome = await runMiddleware(aiModeratorMiddleware, { body: { content: 'ab' } });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(outcome.nextCalled).toBe(true);
  });
});

describe('AI moderation — privacy dei log', () => {
  it('non scrive il contenuto utente nei log', async () => {
    process.env.AI_MODERATION_MODE = 'strict';
    globalThis.fetch = jest.fn(() => Promise.resolve(jsonResponse(hateVerdict)));

    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    await runMiddleware(aiModeratorMiddleware, { body: { content: TEXT } });

    const logged = [...logSpy.mock.calls, ...warnSpy.mock.calls, ...errorSpy.mock.calls]
      .map((call) => JSON.stringify(call))
      .join(' ');

    expect(logged).not.toContain('testo-sensibile-xyz');
  });
});
