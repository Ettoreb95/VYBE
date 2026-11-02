import { test, expect } from '@playwright/test';
import {
  buildApiUser,
  signupApiUser,
  createLoggedInBrowserContext,
  ensureTopicMembership,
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
 * L'autore esegue l'onboarding del topic (percorso reale, GET /api/v1/topics/:id)
 * prima di pubblicare: in un ambiente production-like, senza
 * TOPIC_ACCESS_TEST_BYPASS, requireTopicMembership('publish') richiede una
 * membership di topic con level >= 1. Non è un bypass: è lo stesso passaggio che
 * il prodotto prevede al primo accesso a un topic. */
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

      // 0. Onboarding topic dell'autore (prerequisito reale per pubblicare)
      await ensureTopicMembership(pageA.request, 'insight');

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
