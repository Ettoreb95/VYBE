import { expect } from '@playwright/test';

export class ChatPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/messages');
    await expect(this.page).toHaveURL(/\/messages/);
  }

  async openConversationWith(username) {
    await this.goto();
    await this.page.getByText(new RegExp(`@?${username}`, 'i')).first().click();
  }

  async sendMessage(text) {
    const input = this.page.locator('textarea, input[type="text"]').first();
    await input.fill(text);
    await input.press('Enter');
  }

  async expectMessageVisible(text) {
    await expect(this.page.getByText(text)).toBeVisible();
  }
}

export default ChatPage;

