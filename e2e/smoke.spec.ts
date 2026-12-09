import { expect, test } from '@playwright/test';

test.describe('Smoke - application démarrée', () => {
  test("E2E-00a : la page d'accueil s'affiche et l'API est opérationnelle", async ({ page }, testInfo) => {
    await page.goto('/');

    await expect(page).toHaveTitle('TaskFlow');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bienvenue sur TaskFlow');
    await expect(page.getByRole('status')).toContainText('API opérationnelle');

    // Preuve d'exécution jointe au rapport HTML
    await testInfo.attach('accueil', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  });

  test('E2E-00b : une route inconnue affiche la page 404 avec un lien de retour', async ({ page }) => {
    await page.goto('/une/page/inexistante');

    await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible();
    await page.getByRole('link', { name: 'Retour à l’accueil' }).click();
    await expect(page).toHaveURL('/');
  });

  test('E2E-00c : le menu de navigation est utilisable sur mobile', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Scénario spécifique au viewport mobile');
    await page.goto('/');

    await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeHidden();
    await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Navigation mobile' })).toBeVisible();
  });
});
