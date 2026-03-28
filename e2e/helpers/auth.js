import { chromium, request as pwRequest } from '@playwright/test';
import { TEST_USER } from './testUser.js';

export default async function globalSetup() {
  const apiBase = process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:5001';

  const browser = await chromium.launch();
  const context = await browser.newContext();
  const request = await pwRequest.newContext({ baseURL: apiBase });

  // Try to create the user; if it exists, ignore error
  try {
    const res = await request.post('/api/v1/auth/signup', {
      data: {
        email: TEST_USER.email,
        username: TEST_USER.username,
        password: TEST_USER.password,
      },
    });
    // Accept 200/201; if 409/400 due to duplicate, it's fine
    if (!res.ok() && res.status() >= 500) {
      console.warn('Signup failed with server error:', res.status());
    }
  } catch (e) {
    console.warn('Signup error (ignored if duplicate):', e?.message);
  }

  // Sign in to populate cookies into the browser context
  const loginRes = await request.post('/api/v1/auth/signin', {
    data: { email: TEST_USER.email, password: TEST_USER.password },
  });
  if (!loginRes.ok()) {
    const body = await loginRes.text();
    throw new Error(`Login failed (${loginRes.status()}): ${body}`);
  }

  // Persist storage state for all tests
  await request.storageState({ path: 'e2e/storageState.json' });
  await request.dispose();
  await browser.close();
}
