import { test, expect } from '@playwright/test';

test.describe('Post', () => {
  test('Crea post testo → appare nel feed', async ({ page }) => {
    const content = `E2E post ${Date.now()}`;
    await page.goto('/');
    await page.getByRole('button', { name: /crea post|nuovo thread/i }).click();
    await page.locator('textarea').fill(content);
    await Promise.all([
      page.waitForSelector(`text=${content}`),
      page.getByRole('button', { name: /pubblica/i }).click(),
    ]);
    await expect(page.getByText(content).first()).toBeVisible();
  });

  test('Crea post con immagine → upload + preview', async ({ page }) => {
    // 1x1 PNG buffer
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/w8AAukB9Vq0UuEAAAAASUVORK5CYII=';
    const buffer = Buffer.from(pngBase64, 'base64');
    const content = `E2E image ${Date.now()}`;

    await page.goto('/');
    await page.getByRole('button', { name: /crea post|nuovo thread/i }).click();
    await page.locator('textarea').fill(content);

    // Attiva pannello media e carica file
    await page.getByRole('button', { name: /upload file/i }).click().catch(() => {});
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'tiny.png',
      mimeType: 'image/png',
      buffer,
    });
    // Anteprima presente nel modal
    await expect(page.locator('img')).toBeVisible();

    await Promise.all([
      page.waitForSelector(`text=${content}`),
      page.getByRole('button', { name: /pubblica/i }).click(),
    ]);
    // Immagine presente nel feed (prima card che contiene il testo)
    const post = page.locator('article, div').filter({ hasText: content }).first();
    await expect(post.locator('img')).toBeVisible();
  });

  test('Like su post → counter incrementa', async ({ page }) => {
    const marker = `E2E like ${Date.now()}`;
    await page.goto('/');
    await page.getByRole('button', { name: /crea post|nuovo thread/i }).click();
    await page.locator('textarea').fill(marker);
    await Promise.all([
      page.waitForSelector(`text=${marker}`),
      page.getByRole('button', { name: /pubblica/i }).click(),
    ]);

    const post = page.locator('article, div').filter({ hasText: marker }).first();
    const likeButton = post.getByRole('button', { name: /mi piace|like|non mi piace/i });
    const before = (await likeButton.locator('span').last().textContent()) || '0';
    await likeButton.click();
    const after = (await likeButton.locator('span').last().textContent()) || '0';
    expect(parseInt(after || '0', 10)).toBeGreaterThan(parseInt(before || '0', 10));
  });

  test.fixme('Elimina post → scompare dal feed', async () => {});
});

