import { defineConfig, devices } from '@playwright/test';

/* ---------------------------------------------------------------------------
 * Due profili E2E con ambienti backend diversi (FIX 3.5):
 *
 *   core      → backend :5001 con NODE_ENV=test + TOPIC_ACCESS_TEST_BYPASS=true.
 *               Copre i flussi funzionali (post, commenti, auth, profilo,
 *               messaggi, notifiche, visibility, logout).
 *   security  → backend :5002 con NODE_ENV=development e le guardie anti-bot
 *               ATTIVE (honeypot, timing, Turnstile, deliverability email).
 *               Copre signup-antibot.spec.js, che deve osservare il rifiuto
 *               reale di un dominio email usa-e-getta.
 *
 * Le guardie di signup si disattivano solo con NODE_ENV=test
 * (backend/middlewares/signupGuard.js) e il bypass dei topic richiede a sua
 * volta NODE_ENV=test (backend/middlewares/topicAccess.middleware.js): i due
 * profili non possono quindi condividere lo stesso processo backend.
 * Il proxy del dev server Vite è per-processo, quindi ogni profilo ha anche
 * il proprio frontend (:5173 e :5174, vedi VITE_API_PROXY_TARGET).
 *
 * ⚠️  Avvia i test con i server di sviluppo locali SPENTI (o CI=1), altrimenti
 * `reuseExistingServer` può riusare un backend avviato senza queste env e i
 * test falliscono con 403/429.
 * ------------------------------------------------------------------------- */

/* Avvio di Mongo (se non già attivo) e attesa della sua disponibilità.
 * La probe usa `nc -z` (TCP) invece di `mongosh`, che in questo ambiente
 * va in crash (Abort trap: 6) e faceva fallire l'avvio dei webServer. */
const MONGO_BOOTSTRAP =
  "mkdir -p /tmp/vybe-mongo && (nc -z 127.0.0.1 27017 >/dev/null 2>&1 || mongod --dbpath /tmp/vybe-mongo --port 27017 --bind_ip 127.0.0.1 --fork --logpath /tmp/vybe-mongo/mongod.log)";

// Solo il backend "core" fa il bootstrap di Mongo: il "security" si limita ad
// attendere, per evitare due `mongod --fork` concorrenti sulla stessa dbpath.
const WAIT_FOR_MONGO =
  'for i in \\$(seq 1 60); do nc -z 127.0.0.1 27017 >/dev/null 2>&1 && break; sleep 1; done';

const SHARED_BACKEND_ENV =
  "MONGO_URI='mongodb://127.0.0.1:27017/vybe' " +
  "JWT_ACCESS_SECRET='playwright_test_access_secret_32_chars_min__' " +
  "JWT_REFRESH_SECRET='playwright_test_refresh_secret_32_chars_min_' " +
  "LOG_IP_SALT='playwright_test_salt_32_chars_minimum__' " +
  "MASTER_ENCRYPTION_KEY='0000000000000000000000000000000000000000000000000000000000000000' " +
  'DISABLE_RATE_LIMIT=true REDIS_DISABLED=true';

const CORE_BASE_URL = 'http://127.0.0.1:5173';
const SECURITY_BASE_URL = 'http://127.0.0.1:5174';

export default defineConfig({
  testDir: './e2e',
  timeout: 30 * 1000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['github'], ['html', { outputFolder: 'playwright-report', open: 'never' }]]
    : [['html', { open: 'never' }]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || CORE_BASE_URL,
    storageState: 'e2e/storageState.json',
    extraHTTPHeaders: { 'cache-control': 'no-cache' },
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    headless: true,
  },
  expect: { timeout: 10 * 1000 },
  globalSetup: './e2e/global-setup.js',
  webServer: [
    {
      // Backend "core": ambiente di test, topic bypass attivo.
      command: `bash -lc "${MONGO_BOOTSTRAP} && PORT=5001 NODE_ENV=test TOPIC_ACCESS_TEST_BYPASS=true ${SHARED_BACKEND_ENV} npm run start"`,
      url: 'http://127.0.0.1:5001/api/v1/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
      cwd: './backend',
    },
    {
      // Backend "security": anti-bot attivo. NODE_ENV non-test ⇒ validate-env
      // richiede anche CORS_ORIGIN/FRONTEND_URL/BACKEND_URL.
      command: `bash -lc "${WAIT_FOR_MONGO} && PORT=5002 NODE_ENV=development ${SHARED_BACKEND_ENV} CORS_ORIGIN='${SECURITY_BASE_URL}' FRONTEND_URL='${SECURITY_BASE_URL}' BACKEND_URL='http://127.0.0.1:5002' EMAIL_FROM='e2e@example.test' RESEND_API_KEY='playwright_dummy_resend_key' npm run start"`,
      url: 'http://127.0.0.1:5002/api/v1/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
      cwd: './backend',
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
      url: `${CORE_BASE_URL}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
      cwd: './frontend',
    },
    {
      // Frontend "security": proxa /api/v1 verso il backend con anti-bot attivo.
      command: `VITE_API_PROXY_TARGET=http://127.0.0.1:5002 npm run dev -- --host 127.0.0.1 --port 5174 --strictPort`,
      url: `${SECURITY_BASE_URL}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
      cwd: './frontend',
    },
  ],
  projects: [
    {
      name: 'core',
      testIgnore: /signup-antibot\.spec\.js/,
      use: { ...devices['Desktop Chrome'], baseURL: CORE_BASE_URL },
    },
    {
      name: 'security',
      testMatch: /signup-antibot\.spec\.js/,
      use: { ...devices['Desktop Chrome'], baseURL: SECURITY_BASE_URL },
    },
  ],
});
