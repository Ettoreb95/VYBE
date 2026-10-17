import { test, expect } from '@playwright/test';
import {
  buildApiUser,
  signupApiUser,
  createLoggedInBrowserContext,
  csrfPost,
} from './helpers/apiUser.js';

/* Scenario: un post con visibilità "contacts" non deve essere visibile nel feed
 * di un utente che NON è contatto dell'autore, mentre resta visibile all'autore.
 *
 * Due utenti fresh (A autore, B non-contatto) creati via API. A pubblica un post
 * con visibility:"contacts" contenente un marker univoco, poi si verifica che:
 *  - il marker compaia nel feed di A (sanity: il post è stato creato),
 *  - il marker NON compaia nel feed di B.
 *
 * ⚠️ Su un server avviato con NODE_ENV=development (senza
 * TOPIC_ACCESS_TEST_BYPASS) il middleware requireTopicMembership('publish')
 * blocca la creazione con 403 LEVEL_TOO_LOW perché gli utenti fresh non hanno
 * membership di topic. Vedi TEST_REPORT_E2E.md (BUG E2E-02). */
test.describe('Visibilità — post "contacts" non visibile a un non-contatto', () => {
  test('Il post contacts non compare nel feed di un non-contatto', async ({ browser, request }) => {
    const userA = buildApiUser('e2evisA');
    const userB = buildApiUser('e2evisB');
    await signupApiUser(userA, request);
    await signupApiUser(userB, request);

    const contextA = await createLoggedInBrowserContext(browser, userA);
    const contextB = await createLoggedInBrowserContext(browser, userB);
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      const marker = `E2E visibility contacts ${Date.now()}`;

      // 1. A pubblica un post con visibilità "contacts" (A e B NON sono contatti)
      const created = await csrfPost(pageA.request, '/api/v1/posts/create', {
        content: marker,
        topic: 'insight',
        visibility: 'contacts',
      });
      const createdBody = await created.text().catch(() => '');
      expect(
        created.ok(),
        `Creazione post "contacts" fallita (${created.status()}): ${createdBody}`,
      ).toBeTruthy();

      // 2. Sanity: l'autore vede sempre il proprio post nel feed
      const feedARes = await pageA.request.get('/api/v1/posts/feed?limit=50');
      const feedA = await feedARes.json().catch(() => ({}));
      expect(
        (feedA?.posts || []).some((p) => p?.content === marker),
        "Il post non compare nel feed del suo autore",
      ).toBeTruthy();

      // 3. B (non-contatto) NON deve vedere il post "contacts"
      const feedBRes = await pageB.request.get('/api/v1/posts/feed?limit=50');
      const feedB = await feedBRes.json().catch(() => ({}));
      expect(
        (feedB?.posts || []).some((p) => p?.content === marker),
        'Un post "contacts" è visibile nel feed di un utente non-contatto',
      ).toBeFalsy();
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});
