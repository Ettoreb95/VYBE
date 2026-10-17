import { test, expect } from '@playwright/test';
import {
  buildApiUser,
  signupApiUser,
  createLoggedInApiContext,
  csrfPost,
} from './helpers/apiUser.js';

/* Scenario: un secondo utente mette "follow" all'utente loggato.
 * Ci si aspetta che la notifica venga persistita e che badge + lista
 * su /notifications si aggiornino.
 *
 * ⚠️ Questo spec è atteso ROSSO sull'ambiente di sviluppo attuale:
 * con NODE_ENV=development + REDIS_DISABLED=true, createNotification()
 * accoda il job su una coda BullMQ "mocked" che scarta il payload senza
 * lanciare eccezioni, quindi il fallback di persistenza non scatta e la
 * notifica non viene mai salvata. Vedi TEST_REPORT_E2E.md (BUG E2E-01). */
test.describe('Notifiche — follow genera una notifica', () => {
  test('Badge non letti e lista si aggiornano dopo un follow', async ({ page, request }) => {
    // Utente B (fresh) creato via API
    const userB = buildApiUser('e2enotif');
    await signupApiUser(userB, request);

    // Id dell'utente loggato (A) dal suo storageState
    const meRes = await page.request.get('/api/v1/auth/me');
    const me = await meRes.json();
    const aId = me?.user?._id || me?.data?.user?._id || me?.data?._id;
    expect(aId, "Impossibile recuperare l'id dell'utente loggato").toBeTruthy();

    // B segue A
    const ctxB = await createLoggedInApiContext(userB);
    try {
      const followRes = await csrfPost(ctxB, `/api/v1/user/follow/${aId}`);
      expect(followRes.ok(), `Follow fallito: ${followRes.status()}`).toBeTruthy();
    } finally {
      await ctxB.dispose();
    }

    // 1. La notifica di follow deve essere persistita lato server
    const listRes = await page.request.get('/api/v1/notifications');
    const listBody = await listRes.json().catch(() => ({}));
    const notifications = listBody?.data?.notifications || [];
    const fromB = notifications.find(
      (n) => n?.type === 'follow' && (n?.sender?.username || '') === userB.username,
    );
    expect(
      fromB,
      `Nessuna notifica di follow da ${userB.username}: il backend non persiste le notifiche in dev (notificationQueue.mock scarta il job)`,
    ).toBeTruthy();

    // 2. UI: badge non letti sulla BottomNav
    await page.goto('/notifications');
    const notificationsLink = page.locator('a[href="/notifications"]').first();
    await expect(notificationsLink).toHaveAttribute('aria-label', /\(\d+\)/);

    // 3. UI: la lista contiene la riga del follower
    await expect(page.getByText(userB.username).first()).toBeVisible();
  });
});
