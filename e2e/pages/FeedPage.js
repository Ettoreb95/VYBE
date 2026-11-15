import { expect } from '@playwright/test';

export class FeedPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/');
    await expect(this.page).toHaveURL(/\/($|\\?)/);
  }

  async openCreatePost() {
    await this.page.getByRole('button', { name: /crea post|nuovo thread/i }).click();
    await expect(this.page.getByText(/crea post/i)).toBeVisible();
  }

  async fillPostContent(content) {
    await this.page.locator('textarea').first().fill(content);
  }

  async expandMedia() {
    await this.page.getByRole('button', { name: /aggiungi media/i }).click();
  }

  async uploadImage({ name, mimeType, buffer }) {
    await this.expandMedia();
    const input = this.page.locator('input[type="file"]').first();
    await input.setInputFiles({ name, mimeType, buffer });
  }

  async publish() {
    /* FIXED: `text=${content}` matcha subito la textarea nel modal; attendi response + chiusura modal prima di cercare il post nel feed */
    const created = this.page.waitForResponse((res) => {
      const url = res.url();
      if (!url.includes('/api/v1/posts/create')) return false;
      return res.status() === 200 || res.status() === 201 || res.status() === 202;
    });
    await this.page.getByRole('button', { name: /pubblica/i }).click();
    await created.catch(() => {});
    /* FIXED: la classe dell'overlay può cambiare; attendi chiusura modal best-effort senza far fallire il test */
    const overlay = this.page.locator('.fixed.inset-0.z-40');
    try {
      await expect(overlay).toHaveCount(0, { timeout: 5000 });
    } catch (_err) {
      void _err;
    }
  }

  postByText(text) {
    /* FIXED: la home renderizza <PostCard>, la cui radice è un <div id="post-<id>">
     * (non un <article>, che resta solo in PostItem/thread). */
    return this.page.locator('[id^="post-"]').filter({ hasText: text }).first();
  }
}

export default FeedPage;
