import { test, expect } from '@playwright/test';
import { TEST_USER } from './helpers/testUser.js';

test.describe('Profilo', () => {
  test('Visita profilo → mostra post dell’utente', async ({ page }) => {
    const marker = `E2E profile post ${Date.now()}`;
    // Crea un post
    await page.goto('/');
    await page.getByRole('button', { name: /crea post|nuovo thread/i }).click();
    await page.locator('textarea').fill(marker);
    await Promise.all([
      page.waitForSelector(`text=${marker}`),
      page.getByRole('button', { name: /pubblica/i }).click(),
    ]);

    // Visita profilo
    await page.goto(`/profile/${TEST_USER.username}`);
    await expect(page.getByText('@' + TEST_USER.username)).toBeVisible();
    await expect(page.getByText(marker)).toBeVisible();
  });

  test('Modifica bio → salva e visualizza aggiornata', async ({ page }) => {
    await page.goto(`/profile/${TEST_USER.username}`);
    // Apri modal modifica profilo
    await page.getByRole('button', { name: /modifica profilo|edit profile/i }).click();
    const bio = `Bio E2E ${Date.now()}`;
    await page.getByLabel(/bio/i).fill(bio).catch(async () => {
      await page.locator('textarea').first().fill(bio);
    });
    await page.getByRole('button', { name: /salva|save/i }).click();
    await expect(page.getByText(bio)).toBeVisible();
  });
});

