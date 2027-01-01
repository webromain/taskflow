import { expect, test, type Page } from '@playwright/test';

/** Crée un compte jetable par le formulaire d'inscription : aucun besoin des données de démo. */
async function signUp(page: Page) {
  const unique = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  await page.goto('/register');
  await page.getByLabel('Nom').fill('Test E2E');
  await page.getByLabel('Adresse e-mail').fill(`e2e-${unique}@example.com`);
  await page.getByLabel(/^Mot de passe/).fill('Motdepasse1');
  await page.getByLabel('Confirmer le mot de passe').fill('Motdepasse1');
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL('/');
}

test.describe('Smoke - application démarrée', () => {
  test("E2E-00a : un visiteur non connecté arrive sur la page de connexion et l'API répond", async ({
    page,
  }, testInfo) => {
    const health = await page.request.get('/api/health');
    expect(await health.json()).toMatchObject({ status: 'ok', db: 'up' });

    await page.goto('/');

    await expect(page).toHaveTitle('TaskFlow');
    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connexion');
    await expect(page.getByLabel('Adresse e-mail')).toBeVisible();
    await expect(page.getByLabel('Mot de passe')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Se connecter' })).toBeEnabled();

    // Preuve d'exécution jointe au rapport HTML
    await testInfo.attach('connexion', {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
  });

  test('E2E-00b : une route inconnue affiche la page 404 avec un lien de retour', async ({
    page,
  }) => {
    await signUp(page);
    await page.goto('/une/page/inexistante');

    await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible();
    await page.getByRole('link', { name: 'Retour à l’accueil' }).click();
    await expect(page).toHaveURL('/');
  });

  test('E2E-00c : le menu de navigation est utilisable sur mobile', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Scénario spécifique au viewport mobile');
    await signUp(page);
    await page.goto('/');

    await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeHidden();
    await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    const menu = page.getByRole('navigation', { name: 'Navigation mobile' });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('button', { name: 'Déconnexion' })).toBeVisible();

    await menu.getByRole('link', { name: 'Tâches' }).click();
    await expect(page).toHaveURL('/tasks');
    await expect(menu).toBeHidden();
  });
});
