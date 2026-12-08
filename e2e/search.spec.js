import { test, expect } from '@playwright/test';
import { TEST_USER } from './helpers/testUser.js';

/* Entry point di ricerca reale: `SearchBar` (`#header-search`), montato in
 * `MainLayout` per tutti gli utenti autenticati. La pagina `/search` rende i
 * risultati; l'input vive nel layout, non dentro la pagina. */

test.describe('Ricerca', () => {
  test('Cerca username esistente → risultati visibili', async ({ page }) => {
    await page.goto('/');
    const input = page.locator('#header-search');
    await expect(input).toBeVisible();
    await input.fill(TEST_USER.username);
    await input.press('Enter');

    // Navigazione ai risultati
    await expect(page).toHaveURL(/\/search\?q=/);
    await expect(
      page.getByRole('heading', { name: `Risultati per "${TEST_USER.username}"` }),
    ).toBeVisible();

    // Risultato reale: la card utente linka il profilo (scoping alla sezione "Persone"
    // per non confondere con altri eventuali link al profilo presenti nel layout).
    const peopleSection = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Persone' }) });
    const profileLink = peopleSection.locator(`a[href="/profile/${TEST_USER.username}"]`);
    await expect(profileLink).toBeVisible();

    // Persistenza: dopo refresh i risultati arrivano dal backend
    await page.reload();
    await expect(profileLink).toBeVisible();
  });

  test('Cerca termine inesistente → stato empty risultati visibile', async ({ page }) => {
    await page.goto('/');
    const term = `zzz${Date.now()}`;
    const input = page.locator('#header-search');
    await input.fill(term);
    await input.press('Enter');

    await expect(page).toHaveURL(new RegExp(`/search\\?q=${term}`));
    await expect(page.getByText(new RegExp(`Nessun risultato trovato per "${term}"`))).toBeVisible();
  });

  test('Pagina ricerca senza query → invito a cercare', async ({ page }) => {
    await page.goto('/search');
    await expect(page.getByText('Inizia a cercare...')).toBeVisible();
  });

  test('Errore API ricerca → messaggio di errore visibile', async ({ page }) => {
    // Intercetta la ricerca e forza un 500: determinismo, nessuna dipendenza esterna.
    await page.route('**/api/v1/search**', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'boom' }),
      }),
    );

    await page.goto('/search?q=errore');
    await expect(
      page.getByText('Impossibile completare la ricerca. Riprova più tardi.'),
    ).toBeVisible();
  });
});
