import { test, expect } from '@playwright/test';
import { TEST_USER } from './helpers/testUser.js';
import { ensureTopicMembership } from './helpers/apiUser.js';

test.describe('Profilo', () => {
  test('Visita profilo → mostra post dell’utente', async ({ page }) => {
    /* FIXED: crea post via API (cookie auth) per rendere il test deterministico e indipendente dal modal CreatePost */
    const marker = `E2E profile post ${Date.now()}`;

    await page.goto('/');

    /* Onboarding topic (percorso reale): in un ambiente production-like il
     * middleware requireTopicMembership('publish') richiede membership level >= 1.
     * Non è un bypass: è il passaggio previsto al primo accesso a un topic. */
    await ensureTopicMembership(page.request, 'insight');

    const csrfRes = await page.request.get('/api/v1/auth/csrf-token');
    const csrfBody = await csrfRes.json().catch(() => null);
    const csrfToken = csrfBody?.data?.token;

    const created = await page.request.post('/api/v1/posts/create', {
      multipart: { content: marker, topic: 'insight' },
      headers: csrfToken ? { 'x-csrf-token': csrfToken } : undefined,
    });
    expect(created.ok()).toBeTruthy();

    // Visita profilo
    await page.goto(`/profile/${TEST_USER.username}`);
    await expect(page.getByText('@' + TEST_USER.username)).toBeVisible();
    await expect(page.getByText(marker)).toBeVisible();
  });

  test('Modifica bio → salva e visualizza aggiornata', async ({ page }) => {
    /* FIXED: textarea Bio non ha label associata; usa selettore del modal + textarea */
    await page.goto(`/profile/${TEST_USER.username}`);
    // Apri modal modifica profilo
    await page.getByRole('button', { name: /modifica profilo|edit profile/i }).click();
    const bio = `Bio E2E ${Date.now()}`;
    const modal = page.locator('[role="dialog"], .fixed.inset-0').first();
    await expect(modal).toBeVisible();
    await modal.locator('textarea').first().fill(bio);
    await page.getByRole('button', { name: /salva|save/i }).click();
    await expect(page.getByText(bio)).toBeVisible();
  });
});
