import { request as pwRequest } from '@playwright/test';
import { TEST_USER } from './helpers/testUser.js';

/* ===========================================================================
 * Bootstrap riproducibile dello storageState per il collaudo E2E isolato.
 *
 * Riusa il flusso del setup esistente (e2e/global-setup.js): signup
 * idempotente + signin via API contro l'origine del frontend Vite (che proxa
 * /api/v1 verso il backend), così i cookie JWT restano validi per il browser.
 * Qui viene parametrizzato per generare UNO stato per profilo, in una
 * directory esterna al repository (mai versionata).
 *
 * - Il percorso di registrazione parte SENZA sessione (context API anonimo).
 * - Email su dominio riservato `.local` (RFC 6761): non instradabile, nessuna
 *   posta reale inviata, deliverability considerata valida dal backend.
 * - Profili su DB distinti: lo stesso account seed esiste in entrambi senza
 *   interferenze.
 * - Nessuna sessione reale e nessun segreto viene scritto nel repository.
 * ========================================================================= */

const PROFILES = [
  {
    name: 'regression',
    baseUrl: process.env.QA_E2E_BASE_REGRESSION || 'http://127.0.0.1:5183',
    statePath: process.env.QA_E2E_STATE_REGRESSION,
  },
  {
    name: 'prodlike',
    baseUrl: process.env.QA_E2E_BASE_PRODLIKE || 'http://127.0.0.1:5184',
    statePath: process.env.QA_E2E_STATE_PRODLIKE,
  },
];

const signupPayload = (user) => ({
  email: user.email,
  username: user.username,
  password: user.password,
  name: 'Playwright',
  surname: 'E2E',
  age: 25,
  country: 'IT',
  sex: 'O',
});

async function ensureUserExists(ctx, user) {
  const res = await ctx.post('/api/v1/auth/signup', { data: signupPayload(user) });
  if (res.ok()) return 'created';
  // 409/400 = utente già esistente: setup idempotente su run ripetute.
  if (res.status() === 409 || res.status() === 400) return 'exists';
  const body = await res.text().catch(() => '');
  throw new Error(`QA E2E signup failed (${res.status()}): ${body}`);
}

async function loginAndPersistState(ctx, user, statePath) {
  const res = await ctx.post('/api/v1/auth/signin', {
    data: { email: user.email, password: user.password },
  });
  if (!res.ok()) {
    const body = await res.text().catch(() => '');
    throw new Error(`QA E2E signin failed (${res.status()}): ${body}`);
  }
  await ctx.storageState({ path: statePath });
}

export default async function globalSetup() {
  for (const profile of PROFILES) {
    if (!profile.statePath) {
      throw new Error(
        `[qa-e2e] Percorso storageState mancante per il profilo "${profile.name}" ` +
          '(imposta QA_E2E_STATE_<PROFILO>).',
      );
    }

    const user = {
      email: process.env[`QA_E2E_EMAIL_${profile.name.toUpperCase()}`] || TEST_USER.email,
      username:
        process.env[`QA_E2E_USERNAME_${profile.name.toUpperCase()}`] || TEST_USER.username,
      password: TEST_USER.password,
    };

    // Context anonimo: il percorso di registrazione parte senza sessione.
    const ctx = await pwRequest.newContext({ baseURL: profile.baseUrl });
    try {
      const health = await ctx.get('/api/v1/health').catch(() => null);
      if (!health || !health.ok()) {
        const status = health ? health.status() : 'unreachable';
        throw new Error(
          `QA E2E setup "${profile.name}": app non raggiungibile su ${profile.baseUrl} (status=${status}).`,
        );
      }

      await ensureUserExists(ctx, user);
      await loginAndPersistState(ctx, user, profile.statePath);
    } finally {
      await ctx.dispose();
    }
  }
}
