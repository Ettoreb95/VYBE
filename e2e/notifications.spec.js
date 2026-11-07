import { test, expect } from '@playwright/test';
import {
  buildApiUser,
  signupApiUser,
  createLoggedInApiContext,
  ensureTopicMembership,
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

/* Regressione del targeting: la notifica di commento deve puntare al POST
 * (thread), non al commento. Il click sulla riga deve quindi aprire
 * `/thread/<postId>` — una risorsa reale — e non `/thread/<commentId>`. */
test.describe('Notifiche — click su notifica di commento', () => {
  test('apre il thread del post (risorsa reale)', async ({ page, request }) => {
    // Utente B (fresh) creato via API: sarà l'autore del commento.
    const userB = buildApiUser('e2ecnotif');
    await signupApiUser(userB, request);

    const postContent = `E2E notif comment ${Date.now()}`;
    const commentText = `commento di B ${Date.now()}`;

    // Onboarding topic lungo il percorso REALE (nessun bypass): nel profilo
    // production-like fresh user non può pubblicare/commentare senza membership.
    await ensureTopicMembership(page.request);

    const ctxB = await createLoggedInApiContext(userB);
    try {
      await ensureTopicMembership(ctxB);

      // A (utente loggato dallo storageState) crea il post.
      const postRes = await csrfPost(page.request, '/api/v1/posts/create', {
        content: postContent,
        topic: 'insight',
        visibility: 'public',
      });
      expect(postRes.status(), 'creazione post di A fallita').toBe(201);
      const postId = (await postRes.json())?.post?._id;
      expect(postId).toBeTruthy();

      // B commenta il post di A → genera la notifica di commento per A.
      // `topic` è obbligatorio: requireTopicMembership('comment') lo richiede
      // (nel profilo production-like il bypass topic NON è attivo).
      const commentRes = await csrfPost(ctxB, '/api/v1/comments/create', {
        postId,
        content: commentText,
        topic: 'insight',
        category: 'integrazione',
      });
      expect(commentRes.status(), 'commento di B fallito').toBe(201);

      // Attesa dell'effetto del worker: la notifica è persistita e il suo `ref`
      // punta al POST, che è il target di navigazione atteso dal click.
      await expect
        .poll(
          async () => {
            const listRes = await page.request.get('/api/v1/notifications');
            const listBody = await listRes.json().catch(() => ({}));
            const notifications = listBody?.data?.notifications || [];
            const mine = notifications.find(
              (n) => n?.type === 'comment' && (n?.sender?.username || '') === userB.username,
            );
            return mine ? String(mine.ref) : null;
          },
          {
            message: `Nessuna notifica di commento da ${userB.username}: worker non ha persistito`,
            timeout: 15000,
          },
        )
        .toBe(String(postId));

      // UI: la riga è cliccabile e apre il thread del post.
      await page.goto('/notifications');
      const row = page.locator('div.divide-y > div', { hasText: userB.username }).first();
      await expect(row).toBeVisible({ timeout: 10000 });
      await row.click();
      await expect(page).toHaveURL(new RegExp(`/thread/${postId}`));
      // Risorsa reale: il thread mostra il contenuto del post.
      await expect(page.getByText(postContent).first()).toBeVisible();
    } finally {
      await ctxB.dispose();
    }
  });
});
