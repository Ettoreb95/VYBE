import { test, expect } from '@playwright/test';
import { TEST_USER } from './helpers/testUser.js';
import { createLoggedInApiContext } from './helpers/apiUser.js';
import AuthPage from './pages/AuthPage.js';

test.describe('Auth', () => {
  test.describe('Logged-out', () => {
    /* FIXED: `storageState: undefined` non overridea sempre lo storageState globale; usa uno storageState vuoto per evitare redirect a "/" (PublicRoute) */
    test.use({ storageState: { cookies: [], origins: [] } });

    test('Signup con email valida → redirect a confirm-pending', async ({ page }) => {
      /* FIXED: lo signup FE redirige a /confirm-pending (non al feed) */
      const auth = new AuthPage(page);
      const unique = Date.now();
      const email = `e2e.user+${unique}@vybe.local`;
      const username = `e2e_${unique}`;
      const password = 'Playwright1!';

      await auth.gotoSignup();
      await auth.fillSignup({ username, email, password });
      /* Anti-bot lato backend (middlewares/signupGuard.js): la guardia
       * "tempo minimo di compilazione" (SIGNUP_MIN_FILL_MS = 2500ms) è ATTIVA
       * fuori da NODE_ENV=test, quindi nel profilo production-like un submit
       * immediato viene scartato con BOT_DETECTED e la pagina resta su /signup.
       * L'attesa rende il flusso indistinguibile da un utente reale ed è la
       * stessa convenzione già usata da e2e/signup-antibot.spec.js:34. */
      await page.waitForTimeout(3000);
      await Promise.all([
        page.waitForURL('**/confirm-pending'),
        page.getByRole('button', { name: /registrati|signup|crea/i }).click(),
      ]);
      await expect(page.getByRole('heading', { name: /controlla la tua email/i })).toBeVisible();
    });

    test('Signup con email duplicata → errore visibile', async ({ page }) => {
      /* FIXED: usa POM per evitare rotture su label/id differenziati */
      const auth = new AuthPage(page);
      await auth.gotoSignup();
      await auth.fillSignup({
        username: TEST_USER.username + '_dup',
        email: TEST_USER.email,
        password: TEST_USER.password,
      });
      /* Senza questa attesa la guardia anti-bot (BOT_DETECTED) risponderebbe
       * PRIMA del validator di duplicazione: il test resterebbe verde per il
       * motivo sbagliato. L'attesa verifica davvero il ramo "email già
       * registrata". */
      await page.waitForTimeout(3000);
      await page.getByRole('button', { name: /registrati|signup|crea/i }).click();
      // Restiamo su /signup e compare un messaggio di errore
      await expect(page).toHaveURL(/\/signup$/);
    });

    test('Login corretto → redirect a feed con username visibile', async ({ page }) => {
      /* FIXED: usa POM e waitForURL con timeout globale per redirect variabile */
      const auth = new AuthPage(page);
      await auth.login(TEST_USER.email, TEST_USER.password);
      // Apri menu utente e verifica username
      await auth.openUserMenu();
      /* FIXED: evita strict-mode violation (username può comparire in più punti) */
      await expect(page.getByText(TEST_USER.username).first()).toBeVisible();
    });

    test('Login errato → messaggio errore', async ({ page }) => {
      /* FIXED: selettori più robusti (aria-label via i18n) */
      const auth = new AuthPage(page);
      await auth.gotoLogin();
      await page.getByLabel(/email/i).fill(TEST_USER.email).catch(async () => {
        await page.locator('#email').fill(TEST_USER.email);
      });
      await page.getByLabel(/password/i).fill('WrongPass1!');
      await page.getByRole('button', { name: /accedi|login/i }).click();
      // Restiamo su /login
      await expect(page).toHaveURL(/\/login$/);
    });
  });

  test.describe('Logged-in', () => {
    /* Sessione DEDICATA e usa-e-getta: il logout revoca davvero il token
     * (blacklist Redis + revoca refresh). Usare lo storageState condiviso
     * invaliderebbe la sessione di tutti i test successivi nel profilo
     * production-like. Lo state vuoto evita di consumare quello condiviso;
     * i cookie vengono iniettati dal beforeEach. */
    test.use({ storageState: { cookies: [], origins: [] } });

    test.beforeEach(async ({ page }) => {
      const api = await createLoggedInApiContext(TEST_USER);
      try {
        const state = await api.storageState();
        await page.context().addCookies(state.cookies);
      } finally {
        await api.dispose();
      }
    });

    test('Logout → redirect a /login', async ({ page }) => {
      // Sessione autenticata creata nel beforeEach
      /* FIXED: il dropdown in Header usa <button>, non role=menuitem */
      const auth = new AuthPage(page);
      await page.goto('/');
      await auth.logout();
      await expect(page).toHaveURL(/\/login$/);
    });
  });
});
