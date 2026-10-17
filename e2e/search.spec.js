import { test, expect } from '@playwright/test';
import { TEST_USER } from './helpers/testUser.js';

test.describe('Ricerca', () => {
  /* TODO(e2e-gap): `#header-search` non esiste nel DOM. SearchBar.jsx e
   * Navbar.jsx (che contengono l'input) non sono montati in nessun layout,
   * e /search non espone alcun campo di ricerca: la ricerca è raggiungibile
   * solo via URL diretto `/search?q=...`.
   * Per rendere questi test verdi serve un intervento di prodotto (montare
   * un entry point di ricerca, es. in MainLayout/BottomNav) oppure riscrivere
   * gli spec per navigare direttamente a /search?q=<termine>.
   * Ref: TEST_REPORT_E2E.md — "gap ricerca: nessun input di ricerca montato". */
  test.fixme('Cerca username esistente → risultati visibili', async ({ page }) => {
    await page.goto('/');
    const input = page.locator('#header-search');
    await input.fill(TEST_USER.username);
    await input.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=/);
    await expect(page.getByText('@' + TEST_USER.username)).toBeVisible();
  });

  /* TODO(e2e-gap): vedi nota sopra — nessun input di ricerca montato. */
  test.fixme('Cerca termine inesistente → stato empty visibile', async ({ page }) => {
    await page.goto('/search?q=');
    const term = `zzz${Date.now()}`;
    const input = page.locator('#header-search').first().or(page.getByRole('searchbox'));
    await input.fill(term);
    await input.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/search\\?q=.*${term}`));
    await expect(page.getByText(new RegExp(`Nessun risultato.*${term}`))).toBeVisible();
  });
});

