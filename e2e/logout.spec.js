import { test, expect } from '@playwright/test';
import { TEST_USER } from './helpers/testUser.js';
import { createLoggedInApiContext } from './helpers/apiUser.js';

/* Scenario: l'utente loggato esegue il logout dal pulsante dedicato della
 * BottomNav e viene reindirizzato a /login.
 *
 * Sessione DEDICATA (usa-e-getta). Il logout è DISTRUTTIVO lato server: revoca
 * il refresh token e inserisce il jti dell'access token nella blacklist Redis.
 * Consumare lo storageState condiviso renderebbe non autenticati tutti i test
 * eseguiti dopo, come accadeva nel profilo production-like (dove la revoca è
 * effettiva, a differenza della regressione che gira con il mock Redis di
 * NODE_ENV=test). Qui il test si crea una sessione propria via API e la inietta
 * nel context del browser: la sessione condivisa resta intatta.
 *
 * Nota: questo spec copre il logout dalla BottomNav (data-testid
 * "bottom-nav-logout"). Il logout dal menu dell'Header è già coperto in
 * e2e/auth.spec.js tramite AuthPage.logout(). */
test.describe('Logout dalla BottomNav', () => {
  test.beforeEach(async ({ page }) => {
    const api = await createLoggedInApiContext(TEST_USER);
    try {
      const state = await api.storageState();
      await page.context().addCookies(state.cookies);
    } finally {
      await api.dispose();
    }
  });

  test('Click sul pulsante logout → redirect a /login', async ({ page }) => {
    await page.goto('/');

    const logoutButton = page.getByTestId('bottom-nav-logout');
    await expect(logoutButton).toBeVisible();

    await logoutButton.click();

    await expect(page).toHaveURL(/\/login$/);
  });
});
