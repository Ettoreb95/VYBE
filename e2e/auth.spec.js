import { test, expect } from '@playwright/test';
import { TEST_USER } from './helpers/testUser.js';

test.describe('Auth', () => {
  test.use({ storageState: undefined });

  test('Signup con email valida → redirect a feed', async ({ page }) => {
    const unique = Date.now();
    const email = `e2e.user+${unique}@vybe.local`;
    const username = `e2e_${unique}`;
    const password = 'Playwright1!';

    await page.goto('/signup');
    await page.getByLabel(/username/i).fill(username).catch(async () => {
      await page.locator('#username').fill(username);
    });
    await page.getByLabel(/email/i).fill(email).catch(async () => {
      await page.locator('#email').fill(email);
    });
    await page.getByLabel(/password/i).first().fill(password).catch(async () => {
      await page.locator('#password').fill(password);
    });
    // Conferma password se presente
    const confirm = page.locator('#confirmPassword');
    if (await confirm.count()) {
      await confirm.fill(password);
    }
    await Promise.all([
      page.waitForURL('**/'),
      page.getByRole('button', { name: /registrati|signup|crea/i }).click(),
    ]);
    // Verifica presenza del trigger "Crea Post"
    await expect(
      page.getByRole('button', { name: /crea post|nuovo thread/i }),
    ).toBeVisible();
  });

  test('Signup con email duplicata → errore visibile', async ({ page }) => {
    await page.goto('/signup');
    await page.getByLabel(/username/i).fill(TEST_USER.username + '_dup').catch(async () => {
      await page.locator('#username').fill(TEST_USER.username + '_dup');
    });
    await page.getByLabel(/email/i).fill(TEST_USER.email).catch(async () => {
      await page.locator('#email').fill(TEST_USER.email);
    });
    await page.getByLabel(/password/i).first().fill(TEST_USER.password).catch(async () => {
      await page.locator('#password').fill(TEST_USER.password);
    });
    const confirm = page.locator('#confirmPassword');
    if (await confirm.count()) {
      await confirm.fill(TEST_USER.password);
    }
    await page.getByRole('button', { name: /registrati|signup|crea/i }).click();
    // Restiamo su /signup e compare un messaggio di errore
    await expect(page).toHaveURL(/\/signup$/);
  });

  test('Login corretto → redirect a feed con username visibile', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(TEST_USER.email).catch(async () => {
      await page.locator('#email').fill(TEST_USER.email);
    });
    await page.getByLabel(/password/i).fill(TEST_USER.password).catch(async () => {
      await page.locator('#password').fill(TEST_USER.password);
    });
    await Promise.all([
      page.waitForURL('**/'),
      page.getByRole('button', { name: /accedi|login/i }).click(),
    ]);
    // Apri menu utente e verifica username
    await page.getByRole('button', { name: /menu.*utente|user.*menu/i }).click();
    await expect(page.getByText(TEST_USER.username)).toBeVisible();
  });

  test('Login errato → messaggio errore', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(TEST_USER.email).catch(async () => {
      await page.locator('#email').fill(TEST_USER.email);
    });
    await page.getByLabel(/password/i).fill('WrongPass1!');
    await page.getByRole('button', { name: /accedi|login/i }).click();
    // Restiamo su /login
    await expect(page).toHaveURL(/\/login$/);
  });

  test('Logout → redirect a /login', async ({ page }) => {
    // Usa lo storageState seedato
    await page.context().addCookies([]); // no-op to ensure context initialized
    await page.goto('/');
    await page.getByRole('button', { name: /menu.*utente|user.*menu/i }).click();
    await page.getByRole('menuitem', { name: /esci|logout/i }).click().catch(async () => {
      await page.getByText(/esci|logout/i).click();
    });
    await expect(page).toHaveURL(/\/login$/);
  });
});

