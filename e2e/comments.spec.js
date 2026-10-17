import { test, expect } from '@playwright/test';
import FeedPage from './pages/FeedPage.js';

test.describe('Commenti', () => {
  /* TODO(e2e-drift): la home renderizza <PostCard> e non più <PostItem>.
   * In PostCard il commento si scrive in una <textarea> (placeholder
   * "Scrivi un commento...") e si invia con un <button type="button">"Invia",
   * mentre questi test si aspettano input[type="text"] + button[type="submit"].
   * Il refactor corretto è spostare i test sul dettaglio thread (dove vive
   * PostItem/CommentItem) e usare selettori semantici (placeholder/role).
   * Ref: TEST_REPORT_E2E.md — "drift PostItem → PostCard". */
  test.fixme('Aggiungi commento → appare sotto il post', async ({ page }) => {
    /* FIXED: crea post via UI per garantire che il post appaia subito nel feed (store update), evitando dipendenze dal refetch del feed */
    const feed = new FeedPage(page);
    const marker = `E2E comment target ${Date.now()}`;
    const commentText = `E2E comment ${Date.now()}`;

    await feed.goto();
    await feed.openCreatePost();
    await feed.fillPostContent(marker);
    await feed.publish();

    const post = feed.postByText(marker);
    await expect(post).toBeVisible();
    // Apri discussione/commenti
    await post.locator('div.mt-auto').locator('button').nth(1).click();
    const input = post.locator('input[type="text"]').first();
    await input.fill(commentText);
    await Promise.all([
      expect(post.getByText(commentText)).toBeVisible(),
      post.locator('button[type="submit"]').first().click(),
    ]);
    await expect(post.getByText(commentText)).toBeVisible();
  });

  /* TODO(e2e-drift): vedi nota sopra. Inoltre la card della home non espone
   * alcuna azione "Elimina commento" (esiste solo in CommentItem, usato nel
   * dettaglio thread): serve un refactor del test, non un semplice selettore. */
  test.fixme('Elimina commento → scompare', async ({ page }) => {
    /* FIXED: crea post via UI per garantire post nel feed; poi usa UI CommentItem per delete */
    const feed = new FeedPage(page);
    const marker = `E2E comment delete ${Date.now()}`;
    const commentText = `E2E to delete ${Date.now()}`;

    await feed.goto();
    await feed.openCreatePost();
    await feed.fillPostContent(marker);
    await feed.publish();

    const post = feed.postByText(marker);
    await expect(post).toBeVisible();
    await post.locator('div.mt-auto').locator('button').nth(1).click();
    const input = post.locator('input[type="text"]').first();
    await input.fill(commentText);
    await post.locator('button[type="submit"]').first().click();
    const comment = post.getByText(commentText).first();
    await expect(comment).toBeVisible();

    // Hover per mostrare i pulsanti e clicca "Elimina"
    const commentRow = post.locator('div.group').filter({ hasText: commentText }).first();
    await commentRow.hover();
    await commentRow.getByRole('button', { name: /elimina commento/i }).click();
    await commentRow.getByRole('button', { name: /conferma/i }).click();
    await expect(comment).not.toBeVisible();
  });
});
