import { test, expect } from '@playwright/test';
import FeedPage from './pages/FeedPage.js';
import { TEST_USER } from './helpers/testUser.js';
import { ensureTopicMembership, csrfPost } from './helpers/apiUser.js';

const REPLY_PLACEHOLDER = 'Posta la tua risposta...';

/* Il banner cookie è un overlay `fixed z-[60]`: su viewport mobile copre la
 * reply bar sticky (`z-40`) e intercetta il click sul submit. Un utente reale lo
 * chiude prima di interagire. Chiuderlo NON indebolisce l'asserzione: la POST
 * reale al backend resta verificata. Stesso pattern di e2e/pages/AuthPage.js. */
async function dismissCookieBanner(page) {
  const button = page.getByRole('button', { name: /^(accetta|rifiuta)$/i }).first();
  try {
    await button.waitFor({ state: 'visible', timeout: 3000 });
    await button.click({ timeout: 3000 });
  } catch (_err) {
    void _err;
  }
}

test.describe('Commenti', () => {
  /* Prerequisito reale della pubblicazione: membership di topic con level >= 1
   * (`requireTopicMembership('publish')`). Nel profilo production-like il bypass
   * NON è attivo, quindi l'onboarding va eseguito davvero; in regressione il GET
   * è idempotente. Stesso percorso già usato da posts.spec.js/profile.spec.js. */
  test.beforeEach(async ({ page }) => {
    await ensureTopicMembership(page.request, 'insight');
  });

  /* Superficie "dettaglio thread" (`/thread/:postId` → ThreadDetail): è qui che vivono
   * le azioni reali di discussione (crea / like / rispondi / segnala) e la box di
   * risposta sticky. Verifichiamo creazione + persistenza tramite il backend. */
  test('Aggiungi commento nel dettaglio thread → appare e persiste dopo refresh', async ({
    page,
  }) => {
    const feed = new FeedPage(page);
    const marker = `E2E thread target ${Date.now()}`;
    const commentText = `E2E comment ${Date.now()}`;

    // 1. Crea il post via UI così compare subito nel feed
    await feed.goto();
    await dismissCookieBanner(page);
    await feed.openCreatePost();
    await feed.fillPostContent(marker);
    await feed.publish();

    // 2. Apri il dettaglio thread reale (la card della home è `#post-<id>`)
    const card = feed.postByText(marker);
    await expect(card).toBeVisible();
    const postId = (await card.getAttribute('id'))?.replace(/^post-/, '');
    expect(postId).toBeTruthy();
    await page.goto(`/thread/${postId}`);

    // 3. Scrivi il commento nella box di risposta del thread e invia.
    //    Attendiamo la reale POST del backend: è la prova che il submit è partito.
    const replyBox = page.getByPlaceholder(REPLY_PLACEHOLDER);
    await expect(replyBox).toBeVisible();
    await replyBox.fill(commentText);

    const [createResponse] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/v1/comments/create') && r.request().method() === 'POST',
      ),
      page.locator(`textarea[placeholder="${REPLY_PLACEHOLDER}"] + button`).click(),
    ]);
    expect(createResponse.ok()).toBeTruthy();

    // Il box viene svuotato solo dopo un submit andato a buon fine: se restasse
    // valorizzato, l'asserzione sottostante sarebbe un falso positivo.
    await expect(replyBox).toHaveValue('');

    // 4. Il commento appare nella lista risposte. Scoping al nodo `<p>` del
    //    contenuto (non la textarea, che viene svuotata al submit).
    await expect(page.locator('p').filter({ hasText: commentText })).toBeVisible();

    // 5. Persistenza: dopo il refresh il commento arriva dal backend
    await page.reload();
    await expect(page.locator('p').filter({ hasText: commentText })).toBeVisible();
  });

  /* L'azione "Elimina commento" è esposta solo da `CommentItem`, montato da `PostItem`.
   * `PostItem` è renderizzato dalle tab del profilo (`/profile/:username`); né la home
   * (`PostCard`) né il dettaglio thread (azioni inline) espongono l'eliminazione.
   * Il commento è preparato tramite l'API reale dell'autore (fixture): l'oggetto del
   * test è l'azione DELETE dalla superficie UI autore, non il form della card. Il feed
   * del profilo popola i commenti dal backend, quindi il commento è renderizzato per
   * davvero da `CommentItem`. */
  test('Elimina commento dalla superficie proprietario → scompare e non ricompare dopo refresh', async ({
    page,
  }) => {
    const feed = new FeedPage(page);
    const marker = `E2E comment delete ${Date.now()}`;
    const commentText = `E2E to delete ${Date.now()}`;

    // 1. Crea il post via UI
    await feed.goto();
    await feed.openCreatePost();
    await feed.fillPostContent(marker);
    await feed.publish();

    const card = feed.postByText(marker);
    await expect(card).toBeVisible();
    const postId = (await card.getAttribute('id'))?.replace(/^post-/, '');
    expect(postId).toBeTruthy();

    // 2. Fixture via API reale: il commento è creato dall'autore loggato con `topic`
    //    (richiesto da requireTopicMembership('comment')). La creazione dal form della
    //    card non è percorribile nel profilo production-like (payload senza `topic` →
    //    400): difetto preesistente, fuori dal perimetro di questa integrazione.
    const createRes = await csrfPost(page.request, '/api/v1/comments/create', {
      postId,
      content: commentText,
      topic: 'insight',
      category: 'integrazione',
    });
    expect(createRes.status(), 'creazione fixture commento fallita').toBe(201);

    // 3. Superficie autore reale: il profilo rende il post con `PostItem` → `CommentItem`
    await page.goto(`/profile/${TEST_USER.username}`);
    const post = page.locator('article').filter({ hasText: marker }).first();
    await expect(post).toBeVisible();

    // 4. Apri la discussione: il commento arriva dal backend (non da stato locale)
    await post.getByRole('button', { name: /apri discussione/i }).click();
    await expect(post.getByText(commentText)).toBeVisible();

    // 5. Hover per mostrare i comandi autore, elimina e conferma.
    //    Attendiamo la DELETE reale: senza questa attesa il refresh successivo
    //    potrebbe leggere il commento non ancora cancellato lato server.
    const commentRow = post.locator('div.group').filter({ hasText: commentText }).first();
    await commentRow.hover();
    await commentRow.getByRole('button', { name: /elimina commento/i }).click();
    const [deleteResponse] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/v1/comments/') && r.request().method() === 'DELETE',
      ),
      commentRow.getByRole('button', { name: /^conferma$/i }).click(),
    ]);
    expect(
      deleteResponse.ok(),
      `DELETE commento non riuscito: HTTP ${deleteResponse.status()}`,
    ).toBeTruthy();
    await expect(post.getByText(commentText)).toHaveCount(0);

    // 6. Il commento è stato rimosso lato server: dopo il refresh NON ricompare.
    await page.reload();
    const postAfter = page.locator('article').filter({ hasText: marker }).first();
    await expect(postAfter).toBeVisible();
    await postAfter.getByRole('button', { name: /apri discussione/i }).click();
    await expect(postAfter.getByText(commentText)).toHaveCount(0);
  });
});
