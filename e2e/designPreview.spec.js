import { test, expect } from '@playwright/test';

test.describe('Design Preview (/design-preview)', () => {
  test('la pagina carica e mostra contenuto', async ({ page }) => {
    await page.goto('/design-preview');
    await expect(page).toHaveURL(/design-preview/);
    await expect(page.locator('body')).toBeVisible();
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.length).toBeGreaterThan(10);
  });

  test('non redirige al login (pagina pubblica)', async ({ page }) => {
    await page.goto('/design-preview');
    await expect(page).not.toHaveURL(/login/);
  });
});
