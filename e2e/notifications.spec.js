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
 * La persistenza è ASINCRONA quando la coda BullMQ è attiva (REDIS_DISABLED
 * assente/false): il job viene consumato dal worker notifiche. Nel profilo
 * production-like del collaudo QA la coda è attiva con un worker dedicato,
 * quindi la verifica ATTENDE l'effetto invece di assumerlo sincrono.
 * Con Redis disabilitato il fallback è la persistenza diretta
 * (backend/utils/notificationHelper.js). */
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

    // 1. La notifica di follow deve essere persistita lato server.
    //    Attesa dell'effetto del worker: la condizione verificata è la stessa,
    //    valutata dopo che la coda asincrona ha prodotto la persistenza.
    await expect
      .poll(
        async () => {
          const listRes = await page.request.get('/api/v1/notifications');
          const listBody = await listRes.json().catch(() => ({}));
          const notifications = listBody?.data?.notifications || [];
          return notifications.some(
            (n) => n?.type === 'follow' && (n?.sender?.username || '') === userB.username,
          );
        },
        {
          message: `Nessuna notifica di follow da ${userB.username}: il backend non persiste la notifica`,
          timeout: 15000,
        },
      )
      .toBe(true);

    // 2. UI: badge non letti sulla BottomNav
    await page.goto('/notifications');
    const notificationsLink = page.locator('a[href="/notifications"]').first();
    await expect(notificationsLink).toHaveAttribute('aria-label', /\(\d+\)/);

    // 3. UI: la lista contiene la riga del follower
    await expect(page.getByText(userB.username).first()).toBeVisible();
  });
});
