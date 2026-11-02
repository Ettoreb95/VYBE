import fs from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/* ===========================================================================
 * VYBE — Collaudo E2E isolato (QA)
 *
 * Perché un file separato da playwright.config.js:
 *  - la config di default avvia un `mongod --fork` su 27017 e usa il DB `vybe`:
 *    non è ammesso nel collaudo QA isolato;
 *  - condivide un unico storageState tra i due progetti, quindi il profilo
 *    `security` eredita la sessione generata per il profilo `core`.
 *
 * Questa config:
 *  - NON avvia database: richiede Mongo/Redis QA già attivi su porte dedicate
 *    e ne verifica l'identità tramite QA_E2E_MONGO_URI / REDIS_PORT;
 *  - usa porte esplicite e diverse dai default (5011/5183 e 5012/5184) con
 *    `reuseExistingServer: false`: nessun riuso di server stale;
 *  - genera uno storageState PER PROFILO, in una directory esterna al repo
 *    (mai versionata);
 *  - non inserisce segreti nella stringa di comando dei webServer: i valori
 *    sensibili (JWT_*, MASTER_ENCRYPTION_KEY, LOG_IP_SALT, REDIS_PASSWORD)
 *    vengono ereditati da process.env e non compaiono nei log.
 *
 * Tutte le variabili sono fornite dall'esterno (file env non versionato).
 * Nessun valore di default contiene credenziali o segreti.
 * ========================================================================= */

const RUN_ID = process.env.QA_RUN_ID || 'local';

const required = (name) => {
  const value = process.env[name];
  if (!value || String(value).trim() === '') {
    throw new Error(
      `[qa-e2e] Variabile obbligatoria mancante: ${name}. ` +
        'Esporta la configurazione QA esterna prima di lanciare la suite.',
    );
  }
  return String(value).trim();
};

/* --- Servizi QA dedicati (identità verificata) --------------------------- */
// DB distinti per profilo: i due ambienti non condividono dati.
const MONGO_URI_REGRESSION = required('QA_E2E_MONGO_URI_REGRESSION');
const MONGO_URI_PRODLIKE = required('QA_E2E_MONGO_URI_PRODLIKE');
const REDIS_HOST = required('REDIS_HOST');
const REDIS_PORT = required('REDIS_PORT');

/* Segreti: ereditati da process.env, mai interpolati nei comandi. */
required('JWT_ACCESS_SECRET');
required('JWT_REFRESH_SECRET');
required('MASTER_ENCRYPTION_KEY');
required('LOG_IP_SALT');
required('REDIS_PASSWORD');

/* --- Porte e URL espliciti ---------------------------------------------- */
const REG_BACKEND_PORT = Number(process.env.QA_E2E_REG_BACKEND_PORT || 5011);
const REG_FRONTEND_PORT = Number(process.env.QA_E2E_REG_FRONTEND_PORT || 5183);
const PROD_BACKEND_PORT = Number(process.env.QA_E2E_PROD_BACKEND_PORT || 5012);
const PROD_FRONTEND_PORT = Number(process.env.QA_E2E_PROD_FRONTEND_PORT || 5184);

const REG_BACKEND_URL = `http://127.0.0.1:${REG_BACKEND_PORT}`;
const REG_FRONTEND_URL = `http://127.0.0.1:${REG_FRONTEND_PORT}`;
const PROD_BACKEND_URL = `http://127.0.0.1:${PROD_BACKEND_PORT}`;
const PROD_FRONTEND_URL = `http://127.0.0.1:${PROD_FRONTEND_PORT}`;

/* --- StorageState: fuori dal repository --------------------------------- */
const STATE_DIR = process.env.QA_E2E_STATE_DIR || `/tmp/vybe-qa-${RUN_ID}/e2e-state`;
fs.mkdirSync(STATE_DIR, { recursive: true });
const STATE_REGRESSION = `${STATE_DIR}/storageState.regression.json`;
const STATE_PRODLIKE = `${STATE_DIR}/storageState.prodlike.json`;

/* --- Env backend --------------------------------------------------------- */
// Regressione: NODE_ENV=test ⇒ topic access bypassato e guardie signup spente.
// Il bypass è DICHIARATO e serve solo al profilo di regressione funzionale.
const REGRESSION_BACKEND_ENV = {
  ...process.env,
  PORT: String(REG_BACKEND_PORT),
  NODE_ENV: 'test',
  TOPIC_ACCESS_TEST_BYPASS: 'true',
  DISABLE_RATE_LIMIT: 'true',
  MONGO_URI: MONGO_URI_REGRESSION,
  REDIS_HOST,
  REDIS_PORT,
  REDIS_DISABLED: 'false',
  REDIS_SOCKET_ADAPTER: 'false',
};

// Production-like: NODE_ENV=development ⇒ anti-bot, topic access, moderazione
// e verifica deliverability email RESTANO ATTIVI. Nessun bypass di accesso o
// autorizzazione (nessun TOPIC_ACCESS_TEST_BYPASS, nessun DISABLE_SIGNUP_GUARD,
// nessun DISABLE_CAPTCHA, nessun DISABLE_EMAIL_DELIVERABILITY).
//
// UNICA deroga, dichiarata: DISABLE_RATE_LIMIT.
//   Motivo: il limiter di /api/v1/auth (middlewares/rateLimiter.js — 20 req/15min
//   per IP) conta TUTTE le chiamate auth di un singolo IP. L'harness E2E gira
//   interamente da 127.0.0.1, quindi esaurisce in pochi test il budget pensato
//   per client distinti: da lì i 429 "Troppe richieste" a cascata osservati in
//   run-1 (su /auth/me → app percepita come "non loggata", su /auth/signup →
//   fixture non create). Il flag è il meccanismo che il repository stesso
//   prevede per l'E2E fuori produzione (rateLimiter.js:38-48) e NON tocca
//   accesso, autorizzazione, anti-bot o moderazione.
//   Il limiter resta verificato dai test backend dedicati:
//   tests/rateLimiter.test.js, tests/rateLimiter.isolated.test.js,
//   tests/rateLimit.test.js, __tests__/middlewares/rateLimiter.test.js.
const PRODLIKE_BACKEND_ENV = {
  ...process.env,
  PORT: String(PROD_BACKEND_PORT),
  NODE_ENV: 'development',
  MONGO_URI: MONGO_URI_PRODLIKE,
  REDIS_HOST,
  REDIS_PORT,
  REDIS_DISABLED: 'false',
  REDIS_SOCKET_ADAPTER: 'true',
  DISABLE_RATE_LIMIT: 'true',
  CORS_ORIGIN: PROD_FRONTEND_URL,
  FRONTEND_URL: PROD_FRONTEND_URL,
  BACKEND_URL: PROD_BACKEND_URL,
  // Moderazione AI: mode di DEFAULT dell'ambiente (non forzata a disabled).
  // Il servizio Python di moderazione non è disponibile in QA: vedi report.
};

export default defineConfig({
  testDir: './e2e',
  timeout: 45 * 1000,
  expect: { timeout: 10 * 1000 },
  retries: 0,
  workers: Number(process.env.QA_E2E_WORKERS || 1),
  fullyParallel: false,
  reporter: [['list'], ['json', { outputFile: `${STATE_DIR}/report-${RUN_ID}.json` }]],
  use: {
    extraHTTPHeaders: { 'cache-control': 'no-cache' },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    headless: true,
  },
  globalSetup: './e2e/qa-global-setup.js',
  webServer: [
    {
      // Backend regressione — riuso server vietato.
      command: 'npm run start',
      url: `${REG_BACKEND_URL}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 120 * 1000,
      cwd: './backend',
      env: REGRESSION_BACKEND_ENV,
    },
    {
      // Backend production-like — anti-bot e topic access attivi.
      command: 'npm run start',
      url: `${PROD_BACKEND_URL}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 120 * 1000,
      cwd: './backend',
      env: PRODLIKE_BACKEND_ENV,
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${REG_FRONTEND_PORT} --strictPort`,
      url: `${REG_FRONTEND_URL}/`,
      reuseExistingServer: false,
      timeout: 120 * 1000,
      cwd: './frontend',
      env: { ...process.env, VITE_API_PROXY_TARGET: REG_BACKEND_URL },
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${PROD_FRONTEND_PORT} --strictPort`,
      url: `${PROD_FRONTEND_URL}/`,
      reuseExistingServer: false,
      timeout: 120 * 1000,
      cwd: './frontend',
      env: { ...process.env, VITE_API_PROXY_TARGET: PROD_BACKEND_URL },
    },
  ],
  projects: [
    {
      // Regressione funzionale. Il bypass topic è DICHIARATO qui.
      name: 'regression',
      testIgnore: /signup-antibot\.spec\.js/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: REG_FRONTEND_URL,
        storageState: STATE_REGRESSION,
      },
    },
    {
      // Production-like: nessun bypass di accesso/autorizzazione, anti-bot ON.
      // Include signup-antibot.spec.js: richiede le guardie di signup attive.
      name: 'prodlike',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: PROD_FRONTEND_URL,
        storageState: STATE_PRODLIKE,
      },
    },
  ],
});
