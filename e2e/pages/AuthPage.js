import { expect } from '@playwright/test';

export class AuthPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
  }

  async gotoLogin() {
    await this.page.goto('/login');
    await expect(this.page).toHaveURL(/\/login/);
  }

  async gotoSignup() {
    await this.page.goto('/signup');
    await expect(this.page).toHaveURL(/\/signup/);
  }

  async fillLogin(email, password) {
    await this.page.getByLabel(/email/i).fill(email);
    await this.page.getByLabel(/password/i).fill(password);
  }

  async submitLogin() {
    await this.page.getByRole('button', { name: /accedi|login/i }).click();
  }

  async login(email, password) {
    await this.gotoLogin();
    await this.fillLogin(email, password);
    /* FIXED: `waitForURL('**\/*')` matchava subito la URL corrente (/login),
     * quindi il test proseguiva prima che il redirect fosse completato.
     * Ora si attende esplicitamente di uscire da /login. */
    await Promise.all([
      this.page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15000 }),
      this.submitLogin(),
    ]);
  }

  async fillSignup({ username, email, password }) {
    /* FIXED: i campi del form sono <input> con aria-label i18n. La vecchia
     * regex /nome|name/i matchava sia "Nome" sia "Username" (strict-mode
     * violation) e il fallback cercava <textarea> inesistenti.
     * Usa label esatte, come già fa e2e/signup-antibot.spec.js. */
    await this.page.getByLabel('Nome', { exact: true }).fill('Playwright');
    await this.page.getByLabel('Cognome', { exact: true }).fill('E2E');
    // Il campo data è text+inputMode numeric: si compila nel formato dd/mm/yyyy
    await this.page.getByLabel('Data di nascita', { exact: true }).fill('01/01/1995');
    await this.page.locator('select[aria-label="Sesso"]').selectOption('O');
    await this.page.locator('select[aria-label="Nazione"]').selectOption('IT');
    await this.page.getByLabel('Username', { exact: true }).fill(username);
    await this.page.getByLabel('Email', { exact: true }).fill(email);
    await this.page.getByLabel('Password', { exact: true }).fill(password);
    await this.page.getByLabel('Conferma Password', { exact: true }).fill(password);
  }

  async submitSignup() {
    await this.page.getByRole('button', { name: /registrati|signup|crea/i }).click();
  }

  /** Chiude il banner cookie: è un overlay fixed (z-60) che copre la BottomNav
   *  e intercetta i click sui link di navigazione. */
  async dismissCookieBanner() {
    const bannerButton = this.page.getByRole('button', { name: /^(accetta|rifiuta)$/i }).first();
    try {
      await bannerButton.waitFor({ state: 'visible', timeout: 3000 });
      await bannerButton.click({ timeout: 3000 });
    } catch (_err) {
      void _err;
    }
  }

  async openUserMenu() {
    /* FIXED: l'app non ha un dropdown "menu utente": la BottomNav espone il
     * link "Profilo" verso /profile/:username, che è l'area utente reale. */
    await this.dismissCookieBanner();
    await this.page.getByRole('link', { name: /profilo|profile/i }).first().click();
    await this.page.waitForURL(/\/profile\//, { timeout: 15000 });
  }

  async logout() {
    /* FIXED: il logout reale è il pulsante della BottomNav
     * (data-testid="bottom-nav-logout"); non esiste un menu Header. */
    await this.page.getByTestId('bottom-nav-logout').click();
    await expect(this.page).toHaveURL(/\/login/);
  }
}

export default AuthPage;
