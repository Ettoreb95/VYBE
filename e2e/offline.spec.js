import { test, expect } from '@playwright/test';

test.describe('Offline Page (/offline)', () => {
  test('la pagina carica e mostra contenuto offline', async ({ page }) => {
    await page.goto('/offline');
    await expect(page).toHaveURL(/offline/);
    await expect(page.locator('body')).toBeVisible();
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.length).toBeGreaterThan(10);
  });

  test('non redirige al login (pagina pubblica)', async ({ page }) => {
    await page.goto('/offline');
    await expect(page).not.toHaveURL(/login/);
  });
});
