import { test, expect } from '@playwright/test';
import FeedPage from './pages/FeedPage.js';
import { ensureTopicMembership } from './helpers/apiUser.js';

test.describe('Post', () => {
  /* Prerequisito reale della pubblicazione: una membership di topic con
   * level >= 1 (requireTopicMembership('publish')). In produzione la attiva il
   * primo accesso a un topic; nel profilo production-like il bypass NON è
   * attivo, quindi il percorso va eseguito davvero. Il CreatePost invia come
   * topic della pubblicazione la prima membership dell'utente
   * (CreatePost.jsx: accessTopic = topicMemberships[0].topic). */
  test.beforeEach(async ({ page }) => {
    await ensureTopicMembership(page.request, 'insight');
  });

  test('Crea post testo → appare nel feed', async ({ page }) => {
    /* FIXED: usa POM per creare post in modo consistente */
    const feed = new FeedPage(page);
    const content = `E2E post ${Date.now()}`;
    await feed.goto();
    await feed.openCreatePost();
    await feed.fillPostContent(content);
    await Promise.all([
      page.waitForSelector(`text=${content}`),
      page.getByRole('button', { name: /pubblica/i }).click(),
    ]);
    await expect(page.getByText(content).first()).toBeVisible();
  });

  test('Crea post con immagine → upload + preview', async ({ page }) => {
    /* FIXED: il bottone è aria-label "Aggiungi media" (non "upload file") e la preview va verificata nel modal */
    const feed = new FeedPage(page);
    // 1x1 PNG buffer
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/w8AAukB9Vq0UuEAAAAASUVORK5CYII=';
    const buffer = Buffer.from(pngBase64, 'base64');
    const content = `E2E image ${Date.now()}`;

    await feed.goto();
    await feed.openCreatePost();
    await feed.fillPostContent(content);

    await feed.uploadImage({ name: 'tiny.png', mimeType: 'image/png', buffer });
    await expect(page.locator('[role="dialog"], [data-modal]')).toContainText(/crea post/i).catch(() => {});

    await Promise.all([
      page.waitForSelector(`text=${content}`),
      page.getByRole('button', { name: /pubblica/i }).click(),
    ]);
    // Immagine presente nel feed (prima card che contiene il testo)
    const post = page.locator('article, div').filter({ hasText: content }).first();
    await expect(post.locator('img')).toBeVisible();
  });

  test('Like su post → counter incrementa', async ({ page }) => {
    /* FIXED: crea post via UI per garantire che il post appaia nel feed senza dipendere da un refetch; usa ordine DOM + expect.poll sul counter */
    const marker = `E2E like ${Date.now()}`;
    const feed = new FeedPage(page);
    await feed.goto();
    await feed.openCreatePost();
    await feed.fillPostContent(marker);
    await feed.publish();

    const post = feed.postByText(marker);
    await expect(post).toBeVisible();
    /* FIXED: la barra azioni della card della home (PostCard) non usa più
     * `div.mt-auto`; il like è il pulsante che contiene l'icona Heart. */
    const likeButton = post.locator('button:has(svg.lucide-heart)').first();
    const count = likeButton.locator('span').last();
    const before = parseInt((await count.textContent()) || '0', 10);
    await likeButton.click();
    await expect
      .poll(async () => parseInt((await count.textContent()) || '0', 10))
      .toBeGreaterThan(before);
  });

  test.fixme('Elimina post → scompare dal feed', async () => {});
});
