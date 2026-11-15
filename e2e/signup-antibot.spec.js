import { test, expect } from '@playwright/test';
import AuthPage from './pages/AuthPage.js';

/* Scenario: la registrazione con un dominio email usa-e-getta deve essere
 * rifiutata dal backend (EMAIL_DISPOSABLE), e il widget Turnstile deve essere
 * disattivato in ambiente di test (nessuna VITE_TURNSTILE_SITE_KEY configurata
 * su frontend/.env → il componente non viene renderizzato). */
test.describe('Signup anti-bot', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('Email usa-e-getta rifiutata + Turnstile non renderizzato in test', async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.gotoSignup();

    // Turnstile disattivato in test: il widget non viene montato se manca la site key
    await expect(page.getByTestId('turnstile-widget')).toHaveCount(0);

    const unique = Date.now();
    const username = `e2eab_${unique}`;
    const email = `e2e.ab+${unique}@yopmail.com`; // yopmail.com ∈ DISPOSABLE_DOMAINS

    // Compila il form (label i18n esplicite per evitare ambiguità "Nome"/"Username")
    await page.getByLabel('Nome', { exact: true }).fill('Playwright');
    await page.getByLabel('Cognome', { exact: true }).fill('E2E');
    await page.getByLabel('Data di nascita', { exact: true }).fill('01/01/1995');
    await page.locator('select[aria-label="Sesso"]').selectOption('O');
    await page.locator('select[aria-label="Nazione"]').selectOption('IT');
    await page.getByLabel('Username', { exact: true }).fill(username);
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill('Playwright1!');
    await page.getByLabel('Conferma Password', { exact: true }).fill('Playwright1!');

    // Attende oltre la soglia anti-bot di timing (SIGNUP_MIN_FILL_MS = 2500ms)
    await page.waitForTimeout(3000);

    await page.getByRole('button', { name: /registrati|signup|crea/i }).click();

    // Il backend risponde con { code: 'EMAIL_DISPOSABLE', field: 'email' } → errore sul campo email
    await expect(page.getByText(/email temporanee non sono ammesse/i)).toBeVisible();
    await expect(page).toHaveURL(/\/signup$/);
  });
});
