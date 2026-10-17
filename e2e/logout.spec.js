import { test, expect } from '@playwright/test';

/* Scenario: l'utente loggato (storageState creato in global-setup) esegue il
 * logout dal pulsante dedicato della BottomNav e viene reindirizzato a /login.
 *
 * Nota: questo spec copre il logout dalla BottomNav (data-testid
 * "bottom-nav-logout"). Il logout dal menu dell'Header è già coperto in
 * e2e/auth.spec.js tramite AuthPage.logout(). */
test.describe('Logout dalla BottomNav', () => {
  test('Click sul pulsante logout → redirect a /login', async ({ page }) => {
    await page.goto('/');

    const logoutButton = page.getByTestId('bottom-nav-logout');
    await expect(logoutButton).toBeVisible();

    await logoutButton.click();

    await expect(page).toHaveURL(/\/login$/);
  });
});
