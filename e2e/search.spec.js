import { test, expect } from '@playwright/test';
import { TEST_USER } from './helpers/testUser.js';

test.describe('Ricerca', () => {
  test('Cerca username esistente → risultati visibili', async ({ page }) => {
    await page.goto('/');
    const input = page.locator('#header-search');
    await input.fill(TEST_USER.username);
    await input.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=/);
    await expect(page.getByText('@' + TEST_USER.username)).toBeVisible();
  });

  test('Cerca termine inesistente → stato empty visibile', async ({ page }) => {
    await page.goto('/search?q=');
    const term = `zzz${Date.now()}`;
    const input = page.locator('#header-search').first().or(page.getByRole('searchbox'));
    await input.fill(term);
    await input.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/search\\?q=.*${term}`));
    await expect(page.getByText(new RegExp(`Nessun risultato.*${term}`))).toBeVisible();
  });
});

