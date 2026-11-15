import { test, expect } from '@playwright/test';
import {
  buildApiUser,
  signupApiUser,
  createLoggedInBrowserContext,
} from './helpers/apiUser.js';

/* Scenario: due utenti (due browser context distinti) si scambiano un messaggio.
 * Il destinatario vede comparire il badge "non letti" sulla BottomNav e lo vede
 * azzerarsi dopo aver aperto la conversazione.
 *
 * Nota: entrambi gli utenti sono creati via API ad ogni run per rendere
 * deterministico il conteggio dei non letti (il DB di sviluppo è persistente). */
test.describe('Messaggi — due utenti si scambiano un messaggio', () => {
  test('Il badge non letti compare e si azzera dopo apertura della conversazione', async ({
    browser,
    request,
  }) => {
    const userA = buildApiUser('e2emsgA');
    const userB = buildApiUser('e2emsgB');
    await signupApiUser(userA, request);
    await signupApiUser(userB, request);

    const contextA = await createLoggedInBrowserContext(browser, userA);
    const contextB = await createLoggedInBrowserContext(browser, userB);
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      // 1. B apre una nuova chat con A tramite la ricerca utenti
      await pageB.goto('/messages');
      await pageB.getByRole('button', { name: 'Nuova chat' }).click();
      await pageB.getByPlaceholder(/cerca persone/i).fill(userA.username);
      await pageB
        .getByRole('button', { name: new RegExp(userA.username, 'i') })
        .first()
        .click();

      // 2. B invia un messaggio ad A
      const messageText = `E2E message ${Date.now()}`;
      const composer = pageB.locator('input[type="text"]').first();
      await composer.fill(messageText);
      const sentResponse = pageB.waitForResponse(
        (res) =>
          res.request().method() === 'POST' &&
          /\/api\/v1\/messages\/[0-9a-f]{24}$/i.test(res.url()),
      );
      await composer.press('Enter');
      expect((await sentResponse).ok()).toBeTruthy();
      await expect(pageB.getByText(messageText).first()).toBeVisible();

      // 3. A apre /messages: compare il badge non letti sulla BottomNav
      await pageA.goto('/messages');
      const messagesLink = pageA.locator('a[href="/messages"]').first();
      await expect(messagesLink).toHaveAttribute('aria-label', /\(\d+\)/);

      // 4. A apre la conversazione: il badge si azzera
      const conversationRow = pageA.locator('div.cursor-pointer').first();
      await expect(conversationRow).toBeVisible();
      await conversationRow.click();
      await expect(pageA.locator('input[type="text"]').first()).toBeVisible();
      await expect(messagesLink).not.toHaveAttribute('aria-label', /\(\d+\)/);
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});
