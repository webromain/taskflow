import { expect, test, type Page } from '@playwright/test';
import {
  filtersBar,
  loginAs,
  openAdvancedFilters,
  taskItems,
  tasksList,
  totalText,
  uniqueTitle,
} from './fixtures';

/*
 * Parcours utilisateur de la page Tâches, sur les données de démo (backend/prisma/seed.ts).
 * Rappel des tâches visibles :
 * - alice : 17 (3 projets + 3 personnelles), dont 3 en retard ;
 * - david : 6 (projet « Application mobile » + 1 personnelle).
 */

const taskItem = (page: Page, title: string) =>
  taskItems(page).filter({ has: page.getByRole('heading', { name: title, exact: true }) });

const toast = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });

/** Crée une tâche personnelle par l'API (même session que la page). */
async function createTaskViaApi(page: Page, data: Record<string, unknown>) {
  const res = await page.request.post('/api/tasks', { data });
  expect(res.status()).toBe(201);
}

test.describe('Tâches - consultation', () => {
  test('E2E-01 : la liste affiche les tâches visibles avec leurs informations', async ({
    page,
    baseURL,
  }, testInfo) => {
    await loginAs(page, 'alice', baseURL!);
    await page.goto('/tasks');

    await expect(page.getByRole('heading', { level: 1, name: 'Tâches' })).toBeVisible();
    await expect(totalText(page)).toHaveText('17 tâches');
    await expect(taskItems(page)).toHaveCount(17);

    const ssl = taskItem(page, 'Renouveler le certificat SSL');
    await expect(ssl).toContainText('En retard');
    await expect(ssl).toContainText('Priorité élevée');
    await expect(ssl).toContainText('Expire bientôt');

    const maquettes = taskItem(page, 'Maquettes de la page d’accueil');
    await expect(maquettes.getByRole('link', { name: 'Site vitrine' })).toBeVisible();
    await expect(maquettes).toContainText('Responsable : Chloé Bernard');

    await testInfo.attach('liste', {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
  });

  test('E2E-02 : un utilisateur ne voit que les tâches auxquelles il a accès', async ({
    page,
    baseURL,
  }) => {
    await loginAs(page, 'david', baseURL!);
    await page.goto('/tasks');

    await expect(totalText(page)).toHaveText('6 tâches');
    await expect(taskItem(page, 'Notifications push')).toBeVisible();
    // Tâche personnelle d'Alice et projet dont David n'est pas membre : invisibles
    await expect(page.getByText('Renouveler le certificat SSL')).toHaveCount(0);
    await expect(page.getByText('Site vitrine')).toHaveCount(0);
  });
});

test.describe('Tâches - création, modification, suppression', () => {
  test('E2E-03 : créer une tâche depuis le formulaire', async ({ page, baseURL }, testInfo) => {
    const title = uniqueTitle('Créée en E2E', testInfo.project.name);
    await loginAs(page, 'bob', baseURL!);
    await page.goto('/tasks');

    await page.getByRole('button', { name: 'Nouvelle tâche' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Nouvelle tâche' });
    await dialog.getByLabel('Titre').fill(title);
    await dialog.getByLabel('Description').fill('Décrite par Playwright');
    await dialog.getByLabel('Priorité').selectOption({ label: 'Élevée' });
    await dialog.getByLabel('Échéance').fill('2030-06-15');
    await dialog.getByRole('button', { name: 'Créer la tâche' }).click();

    await expect(dialog).toBeHidden();
    await expect(toast(page, 'Tâche créée')).toBeVisible();
    const item = taskItem(page, title);
    await expect(item).toContainText('Décrite par Playwright');
    await expect(item).toContainText('Priorité élevée');
    await expect(item).toContainText('Échéance : 15 juin 2030');
    await expect(item.getByLabel(`Statut de « ${title} »`)).toHaveValue('TODO');
  });

  test('E2E-04 : le formulaire signale un titre manquant sans fermer la fenêtre', async ({
    page,
    baseURL,
  }) => {
    await loginAs(page, 'bob', baseURL!);
    await page.goto('/tasks');
    await expect(taskItems(page).first()).toBeVisible();
    const before = await taskItems(page).count();

    await page.getByRole('button', { name: 'Nouvelle tâche' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Nouvelle tâche' });
    await dialog.getByRole('button', { name: 'Créer la tâche' }).click();

    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Le titre est obligatoire')).toBeVisible();
    await expect(dialog.getByLabel('Titre')).toHaveAttribute('aria-invalid', 'true');

    // Annuler ne crée rien
    await dialog.getByRole('button', { name: 'Annuler' }).click();
    await expect(dialog).toBeHidden();
    await expect(taskItems(page)).toHaveCount(before);
  });

  test('E2E-05 : modifier le titre et la priorité d’une tâche', async ({
    page,
    baseURL,
  }, testInfo) => {
    const title = uniqueTitle('À modifier', testInfo.project.name);
    await loginAs(page, 'bob', baseURL!);
    await createTaskViaApi(page, { title, priority: 'LOW' });
    await page.goto('/tasks');

    await page.getByRole('button', { name: `Modifier « ${title} »` }).click();
    const dialog = page.getByRole('dialog', { name: 'Modifier la tâche' });
    await expect(dialog.getByLabel('Titre')).toHaveValue(title);
    await dialog.getByLabel('Titre').fill(`${title} (modifiée)`);
    await dialog.getByLabel('Priorité').selectOption({ label: 'Normale' });
    await dialog.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(dialog).toBeHidden();
    await expect(toast(page, 'Tâche modifiée')).toBeVisible();
    await expect(taskItem(page, `${title} (modifiée)`)).toContainText('Priorité normale');
    await expect(taskItem(page, title)).toHaveCount(0);
  });

  test('E2E-06 : changer le statut directement depuis la liste', async ({
    page,
    baseURL,
  }, testInfo) => {
    const title = uniqueTitle('Statut', testInfo.project.name);
    await loginAs(page, 'bob', baseURL!);
    await createTaskViaApi(page, { title, dueDate: '2000-01-01' });
    await page.goto('/tasks');

    const item = taskItem(page, title);
    await expect(item).toContainText('En retard');
    await item.getByLabel(`Statut de « ${title} »`).selectOption({ label: 'Terminée' });

    await expect(toast(page, `« ${title} » : statut mis à jour`)).toBeVisible();
    await expect(item.getByLabel(`Statut de « ${title} »`)).toHaveValue('DONE');
    // Une tâche terminée n'est plus en retard
    await expect(item).not.toContainText('En retard');

    await page.reload();
    await expect(taskItem(page, title).getByLabel(`Statut de « ${title} »`)).toHaveValue('DONE');
  });

  test('E2E-07 : supprimer une tâche après confirmation (et annuler)', async ({
    page,
    baseURL,
  }, testInfo) => {
    const title = uniqueTitle('À supprimer', testInfo.project.name);
    await loginAs(page, 'bob', baseURL!);
    await createTaskViaApi(page, { title });
    await page.goto('/tasks');

    // Annulation : la tâche reste
    await page.getByRole('button', { name: `Supprimer « ${title} »` }).click();
    let dialog = page.getByRole('dialog', { name: 'Supprimer la tâche ?' });
    await expect(dialog).toContainText(title);
    await dialog.getByRole('button', { name: 'Annuler' }).click();
    await expect(dialog).toBeHidden();
    await expect(taskItem(page, title)).toBeVisible();

    // Confirmation : la tâche disparaît
    await page.getByRole('button', { name: `Supprimer « ${title} »` }).click();
    dialog = page.getByRole('dialog', { name: 'Supprimer la tâche ?' });
    await dialog.getByRole('button', { name: 'Supprimer' }).click();
    await expect(toast(page, 'Tâche supprimée')).toBeVisible();
    await expect(taskItem(page, title)).toHaveCount(0);

    await page.reload();
    await expect(taskItems(page).first()).toBeVisible();
    await expect(taskItem(page, title)).toHaveCount(0);
  });
});

test.describe('Tâches - recherche, filtres, tri, pagination', () => {
  test('E2E-08 : la recherche par titre filtre la liste et met à jour l’URL', async ({
    page,
    baseURL,
  }) => {
    await loginAs(page, 'alice', baseURL!);
    await page.goto('/tasks');
    await expect(taskItems(page)).toHaveCount(17);

    await filtersBar(page).getByLabel('Rechercher').fill('CERTIFICAT');
    await expect(page).toHaveURL(/[?&]q=CERTIFICAT/);
    await expect(taskItems(page)).toHaveCount(1);
    await expect(taskItem(page, 'Renouveler le certificat SSL')).toBeVisible();
    await expect(totalText(page)).toHaveText('1 tâche correspondant aux filtres');
  });

  test('E2E-09 : les filtres sont conservés dans l’URL après rechargement', async ({
    page,
    baseURL,
    isMobile,
  }) => {
    await loginAs(page, 'alice', baseURL!);
    await page.goto('/tasks');
    await expect(taskItems(page)).toHaveCount(17);

    await openAdvancedFilters(page, isMobile);
    const bar = filtersBar(page);
    await bar.getByLabel('Statut', { exact: true }).selectOption({ label: 'En cours' });
    await expect(page).toHaveURL(/status=IN_PROGRESS/);
    await bar.getByLabel('Priorité', { exact: true }).selectOption({ label: 'Élevée' });
    await expect(page).toHaveURL(/priority=HIGH/);

    // Maquettes, Écran de connexion, Sauvegarde des bases de données
    await expect(taskItems(page)).toHaveCount(3);

    await page.reload();
    await openAdvancedFilters(page, isMobile);
    await expect(bar.getByLabel('Statut', { exact: true })).toHaveValue('IN_PROGRESS');
    await expect(bar.getByLabel('Priorité', { exact: true })).toHaveValue('HIGH');
    await expect(taskItems(page)).toHaveCount(3);
    for (const item of await taskItems(page).all()) {
      await expect(item.getByRole('combobox')).toHaveValue('IN_PROGRESS');
      await expect(item).toContainText('Priorité élevée');
    }
  });

  test('E2E-10 : le filtre « en retard » n’affiche que les tâches en retard', async ({
    page,
    baseURL,
  }) => {
    await loginAs(page, 'alice', baseURL!);
    await page.goto('/tasks');
    await expect(taskItems(page)).toHaveCount(17);

    await page.getByLabel('Seulement les tâches en retard').click();
    await expect(page).toHaveURL(/overdue=true/);
    await expect(taskItems(page)).toHaveCount(3);
    for (const item of await taskItems(page).all()) {
      await expect(item).toContainText('En retard');
    }
  });

  test('E2E-11 : message quand aucun résultat, puis réinitialisation des filtres', async ({
    page,
    baseURL,
  }, testInfo) => {
    await loginAs(page, 'alice', baseURL!);
    await page.goto('/tasks?q=introuvable-xyz&priority=LOW');

    await expect(page.getByText('Aucune tâche ne correspond à ces filtres')).toBeVisible();
    await expect(tasksList(page)).toHaveCount(0);
    await testInfo.attach('aucun-resultat', {
      body: await page.screenshot(),
      contentType: 'image/png',
    });

    await page.getByRole('button', { name: 'Réinitialiser les filtres', exact: true }).click();
    await expect(page).toHaveURL(/\/tasks$/);
    await expect(taskItems(page)).toHaveCount(17);
    await expect(filtersBar(page).getByLabel('Rechercher')).toHaveValue('');
  });

  test('E2E-12 : un lien avec filtres et tri ouvre la liste déjà filtrée et triée', async ({
    page,
    baseURL,
  }) => {
    await loginAs(page, 'alice', baseURL!);
    await page.goto('/tasks?status=TODO&sort=dueDate');

    // À faire, par échéance croissante, sans échéance en dernier
    await expect(taskItems(page)).toHaveCount(10);
    await expect(taskItems(page).first()).toContainText('Notifications push');
    await expect(taskItems(page).nth(1)).toContainText('Renouveler le certificat SSL');
    await expect(taskItems(page).last()).not.toContainText('Échéance :');
  });

  test('E2E-13 : pagination au-delà de 20 tâches', async ({ page, baseURL }, testInfo) => {
    await loginAs(page, 'chloe', baseURL!);
    // Chloé voit 9 tâches de démo : on en ajoute 15 pour dépasser une page
    for (let i = 1; i <= 15; i++) {
      await createTaskViaApi(page, {
        title: uniqueTitle(`Pagination ${i}`, testInfo.project.name),
      });
    }
    await page.goto('/tasks');

    const pagination = page.getByRole('navigation', { name: 'Pagination' });
    await expect(taskItems(page)).toHaveCount(20);
    await expect(pagination).toContainText(/Page 1 sur \d+/);
    await expect(pagination.getByRole('button', { name: 'Précédent' })).toBeDisabled();

    await pagination.getByRole('button', { name: 'Suivant' }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(pagination).toContainText(/Page 2 sur \d+/);
    await expect(pagination.getByRole('button', { name: 'Précédent' })).toBeEnabled();
  });
});

test.describe('Tâches - mobile', () => {
  test('E2E-14 : sur mobile, les filtres avancés sont repliés derrière « Filtres »', async ({
    page,
    baseURL,
    isMobile,
  }, testInfo) => {
    test.skip(!isMobile, 'Scénario spécifique au viewport mobile');
    await loginAs(page, 'alice', baseURL!);
    await page.goto('/tasks?priority=HIGH');

    const bar = filtersBar(page);
    const toggle = bar.getByRole('button', { name: 'Filtres (1)', exact: true });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(bar.getByLabel('Statut', { exact: true })).toBeHidden();
    await expect(taskItems(page).first()).toBeInViewport();

    await toggle.click();
    await expect(bar.getByLabel('Statut', { exact: true })).toBeVisible();
    await expect(bar.getByLabel('Priorité', { exact: true })).toHaveValue('HIGH');

    await testInfo.attach('filtres-mobile', {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
  });
});
