import { test, request as pwRequest } from '@playwright/test';

/* Helper riusabili per creare utenti "usa e getta" via API e ottenere
 * context (API o browser) già autenticati. Riusa lo stesso schema di
 * e2e/global-setup.js: il baseURL è quello del frontend Vite, che proxa
 * /api/v1 verso il backend. */

/* Risoluzione del baseURL, in ordine di priorità:
 *  1. PLAYWRIGHT_BASE_URL esplicito (comportamento storico preservato);
 *  2. baseURL del progetto Playwright in esecuzione: i profili QA usano
 *     porte dedicate (regression 5183, prodlike 5184) e senza questo passo
 *     gli helper ricadrebbero sul default 5173, non in ascolto;
 *  3. fallback 127.0.0.1:5173 (config originale, profilo `core`).
 * Nessun default nuovo e nessun segreto: solo la porta del profilo attivo. */
function resolveBaseUrl() {
  const fromEnv = process.env.PLAYWRIGHT_BASE_URL;
  if (fromEnv && fromEnv.trim() !== '') return fromEnv.trim();
  try {
    const projectBaseUrl = test.info()?.project?.use?.baseURL;
    if (projectBaseUrl) return projectBaseUrl;
  } catch (_err) {
    // Fuori dal runner Playwright (es. script standalone): si usa il fallback.
    void _err;
  }
  return 'http://127.0.0.1:5173';
}

/* Genera credenziali valide per il validator di signup.
 * - username: /^[A-Za-z0-9_]{3,30}$/
 * - email: TLD .local → dominio riservato → bypassa il check MX nel backend */
export function buildApiUser(prefix = 'e2e') {
  const unique = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return {
    email: `${prefix}.user+${unique}@vybe.local`,
    username: `${prefix}_${unique}`,
    password: 'Playwright1!',
    name: 'E2EBeta',
    surname: 'Beta',
    age: 25,
    country: 'IT',
    sex: 'O',
  };
}

/* Crea l'utente via API (endpoint pubblico, esente da CSRF). */
export async function signupApiUser(user, requestContext) {
  const ctx = requestContext || (await pwRequest.newContext({ baseURL: resolveBaseUrl() }));
  try {
    const res = await ctx.post('/api/v1/auth/signup', {
      data: {
        email: user.email,
        username: user.username,
        password: user.password,
        name: user.name,
        surname: user.surname,
        age: user.age,
        country: user.country,
        sex: user.sex,
      },
    });
    if (!res.ok()) {
      const body = await res.text().catch(() => '');
      throw new Error(`E2E signup failed (${res.status()}): ${body}`);
    }
    const body = await res.json().catch(() => ({}));
    return body?.user || body?.data?.user || body?.data || null;
  } finally {
    if (!requestContext) await ctx.dispose();
  }
}

/* APIRequestContext autenticato (cookie JWT) per l'utente dato. */
export async function createLoggedInApiContext(user) {
  const ctx = await pwRequest.newContext({ baseURL: resolveBaseUrl() });
  const res = await ctx.post('/api/v1/auth/signin', {
    data: { email: user.email, password: user.password },
  });
  if (!res.ok()) {
    await ctx.dispose();
    throw new Error(`E2E signin failed (${res.status()}) for ${user.email}`);
  }
  return ctx;
}

/* Onboarding topic tramite il percorso REALE esposto dal backend:
 * GET /api/v1/topics/:topicId attiva (idempotente) la membership level 1, che è
 * il livello minimo richiesto da requireTopicMembership('publish').
 *
 * Serve nel profilo production-like, dove il bypass di topic access NON è
 * attivo: senza questo passaggio gli utenti fresh non possono pubblicare
 * (403 LEVEL_TOO_LOW) e le fixture falliscono per un motivo diverso da quello
 * che il test intende verificare. Non disattiva alcun controllo: esercita il
 * percorso di onboarding previsto dal prodotto. */
export async function ensureTopicMembership(ctx, topic = 'insight') {
  const res = await ctx.get(`/api/v1/topics/${encodeURIComponent(topic)}`);
  if (!res.ok()) {
    const body = await res.text().catch(() => '');
    throw new Error(`E2E topic onboarding failed (${res.status()}): ${body}`);
  }
  return res.json().catch(() => null);
}

/* POST con header CSRF: obbligatorio per gli endpoint non in whitelist
 * (follow, posts/create, messages, ...). */
export async function csrfPost(ctx, url, data) {
  const csrfRes = await ctx.get('/api/v1/auth/csrf-token');
  const token = (await csrfRes.json().catch(() => null))?.data?.token;
  return ctx.post(url, { data, headers: token ? { 'x-csrf-token': token } : undefined });
}

/* BrowserContext autenticato per l'utente dato (cookie importati via storageState). */
export async function createLoggedInBrowserContext(browser, user) {
  const api = await createLoggedInApiContext(user);
  try {
    const state = await api.storageState();
    const context = await browser.newContext({ baseURL: resolveBaseUrl() });
    await context.addCookies(state.cookies);
    return context;
  } finally {
    await api.dispose();
  }
}
