import { test, expect } from '@playwright/test';

test.describe('Commenti', () => {
  test('Aggiungi commento → appare sotto il post', async ({ page }) => {
    const marker = `E2E comment target ${Date.now()}`;
    const commentText = `E2E comment ${Date.now()}`;

    await page.goto('/');
    await page.getByRole('button', { name: /crea post|nuovo thread/i }).click();
    await page.locator('textarea').fill(marker);
    await Promise.all([
      page.waitForSelector(`text=${marker}`),
      page.getByRole('button', { name: /pubblica/i }).click(),
    ]);

    const post = page.locator('article, div').filter({ hasText: marker }).first();
    // Apri discussione/commenti
    await post.getByRole('button', { name: /discuss|comment/i }).click().catch(async () => {
      await post.locator('button').nth(1).click();
    });
    const input = post.getByRole('textbox');
    await input.fill(commentText);
    await input.press('Enter');
    await expect(post.getByText(commentText)).toBeVisible();
  });

  test('Elimina commento → scompare', async ({ page }) => {
    const marker = `E2E comment delete ${Date.now()}`;
    const commentText = `E2E to delete ${Date.now()}`;

    await page.goto('/');
    await page.getByRole('button', { name: /crea post|nuovo thread/i }).click();
    await page.locator('textarea').fill(marker);
    await Promise.all([
      page.waitForSelector(`text=${marker}`),
      page.getByRole('button', { name: /pubblica/i }).click(),
    ]);

    const post = page.locator('article, div').filter({ hasText: marker }).first();
    await post.getByRole('button', { name: /discuss|comment/i }).click().catch(async () => {
      await post.locator('button').nth(1).click();
    });
    const input = post.getByRole('textbox');
    await input.fill(commentText);
    await input.press('Enter');
    const comment = post.getByText(commentText).first();
    await expect(comment).toBeVisible();

    // Hover per mostrare i pulsanti e clicca "Elimina"
    await comment.hover();
    await post.getByRole('button', { name: /elimina commento/i }).click({ force: true });
    await post.getByRole('button', { name: /conferma/i }).click();
    await expect(comment).not.toBeVisible();
  });
});

