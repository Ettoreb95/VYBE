import { request as pwRequest } from '@playwright/test';

/* Helper riusabili per creare utenti "usa e getta" via API e ottenere
 * context (API o browser) già autenticati. Riusa lo stesso schema di
 * e2e/global-setup.js: il baseURL è quello del frontend Vite, che proxa
 * /api/v1 verso il backend. */

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:5173';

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
  const ctx = requestContext || (await pwRequest.newContext({ baseURL: BASE_URL }));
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
  const ctx = await pwRequest.newContext({ baseURL: BASE_URL });
  const res = await ctx.post('/api/v1/auth/signin', {
    data: { email: user.email, password: user.password },
  });
  if (!res.ok()) {
    await ctx.dispose();
    throw new Error(`E2E signin failed (${res.status()}) for ${user.email}`);
  }
  return ctx;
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
    const context = await browser.newContext({ baseURL: BASE_URL });
    await context.addCookies(state.cookies);
    return context;
  } finally {
    await api.dispose();
  }
}
