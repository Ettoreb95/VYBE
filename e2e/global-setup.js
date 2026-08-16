import { request as pwRequest } from '@playwright/test';
import { TEST_USER } from './helpers/testUser.js';

async function ensureUserExists(requestContext, { email, username, password }) {
  try {
    /* FIXED: backend signup richiede anche dati personali (name/surname/age/country/sex); senza, signup ritorna 400 e i test auth falliscono */
    const res = await requestContext.post('/api/v1/auth/signup', {
      data: {
        email,
        username,
        password,
        name: 'Playwright',
        surname: 'E2E',
        age: 25,
        country: 'IT',
        sex: 'O',
      },
    });
    if (!res.ok() && res.status() >= 500) {
      const body = await res.text().catch(() => '');
      throw new Error(`Signup failed (${res.status()}): ${body}`);
    }
  } catch (err) {
    throw new Error(`E2E setup signup failed: ${err?.message || String(err)}`);
  }
}

async function loginAndPersistState(requestContext, { email, password }) {
  const res = await requestContext.post('/api/v1/auth/signin', { data: { email, password } });
  if (!res.ok()) {
    const body = await res.text().catch(() => '');
    throw new Error(`Login failed (${res.status()}): ${body}`);
  }
  await requestContext.storageState({ path: 'e2e/storageState.json' });
}

export default async function globalSetup() {
  /* FIXED: usa il baseURL del frontend (Vite) così i cookie auth vengono salvati sull'origine del browser (/api/v1 è proxato al backend) */
  const webBase = process.env.PLAYWRIGHT_BASE_URL || process.env.PLAYWRIGHT_WEB_BASE_URL || 'http://127.0.0.1:5173';
  const requestContext = await pwRequest.newContext({ baseURL: webBase });

  const health = await requestContext.get('/api/v1/health').catch(() => null);
  if (!health || !health.ok()) {
    const status = health ? health.status() : 'unreachable';
    await requestContext.dispose();
    throw new Error(
      `E2E setup: app not reachable at ${webBase} (status=${status}). Start frontend+backend before running Playwright.`,
    );
  }

  await ensureUserExists(requestContext, TEST_USER);
  await loginAndPersistState(requestContext, TEST_USER);

  await requestContext.dispose();
}
