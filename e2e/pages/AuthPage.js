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
    await Promise.all([this.page.waitForURL('**/*'), this.submitLogin()]);
  }

  async fillSignup({ username, email, password }) {
    /* FIXED: Signup richiede anche dati personali (nome/cognome/data di nascita/nazione/sesso) + conferma password */
    await this.page
      .getByLabel(/nome|name/i)
      .fill('Playwright')
      .catch(async () => {
        await this.page.locator('textarea[aria-label]').first().fill('Playwright');
      });
    await this.page
      .getByLabel(/cognome|surname/i)
      .fill('E2E')
      .catch(async () => {
        await this.page.locator('textarea[aria-label]').nth(1).fill('E2E');
      });
    await this.page
      .getByLabel(/data.*nascita|birth/i)
      .fill('1995-01-01')
      .catch(async () => {
        await this.page.locator('input[type="date"]').first().fill('1995-01-01');
      });
    await this.page
      .getByLabel(/sesso|sex/i)
      .selectOption('O')
      .catch(async () => {});
    await this.page
      .getByLabel(/nazione|country/i)
      .selectOption('IT')
      .catch(async () => {});

    await this.page.getByLabel(/username/i).fill(username).catch(async () => {
      await this.page.locator('#username').fill(username);
    });
    await this.page.getByLabel(/email/i).fill(email).catch(async () => {
      await this.page.locator('#email').fill(email);
    });
    await this.page.getByLabel(/^password$|password/i).first().fill(password).catch(async () => {
      await this.page.locator('textarea[aria-label*="password" i]').first().fill(password);
    });
    await this.page
      .getByLabel(/conferma|confirm/i)
      .fill(password)
      .catch(async () => {
        const confirm = this.page.locator('textarea[aria-label*="confirm" i]').first();
        if (await confirm.count()) await confirm.fill(password);
      });
  }

  async submitSignup() {
    await this.page.getByRole('button', { name: /registrati|signup|crea/i }).click();
  }

  async openUserMenu() {
    await this.page.getByRole('button', { name: /menu.*utente|user.*menu/i }).click();
  }

  async logout() {
    await this.openUserMenu();
    await this.page.getByRole('button', { name: /logout|esci/i }).click();
    await expect(this.page).toHaveURL(/\/login/);
  }
}

export default AuthPage;
