import { expect, test, type Page } from '@playwright/test';
import {
  filtersBar,
  loginAs,
  navigate,
  openAdvancedFilters,
  otherUserPage,
  signUp,
  taskItem,
  taskItems,
  toast,
  uniqueTitle,
} from './fixtures';

/*
 * Parcours hors page Tâches : comptes, profil, projets et membres, tableau de bord,
 * attribution d'une tâche (AN-05) et droits affichés (AN-10).
 * Les scénarios qui écrivent utilisent des comptes créés à la volée : ils ne modifient
 * aucune donnée de démo lue par les autres tests.
 */

/** Crée un projet depuis la page Projets et ouvre sa page. */
async function createProject(page: Page, name: string, isMobile: boolean) {
  await navigate(page, 'Projets', isMobile);
  await page.getByRole('button', { name: 'Nouveau projet' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Nouveau projet' });
  await dialog.getByLabel('Nom').fill(name);
  await dialog.getByRole('button', { name: 'Créer le projet' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name }).first().click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

/** Ajoute un membre par son e-mail depuis l'onglet Membres du projet ouvert. */
async function addMember(page: Page, email: string, name: string) {
  await page.getByRole('tab', { name: /Membres/ }).click();
  const form = page.getByRole('form', { name: 'Ajouter un membre' });
  await form.getByLabel('Adresse e-mail').fill(email);
  await form.getByRole('button', { name: 'Ajouter' }).click();
  await expect(page.getByRole('list', { name: 'Membres du projet' })).toContainText(name);
}

test.describe('Comptes et profil', () => {
  test('E2E-15 : inscription, déconnexion, puis pages privées inaccessibles', async ({
    page,
    isMobile,
  }) => {
    const account = await signUp(page, 'Nouvel utilisateur');
    await expect(page.getByRole('heading', { level: 1, name: 'Tableau de bord' })).toBeVisible();

    if (isMobile) await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    await page.getByRole('button', { name: 'Déconnexion' }).first().click();
    await expect(page).toHaveURL('/login');

    // Sans session, une page privée renvoie vers la connexion…
    await page.goto('/tasks');
    await expect(page).toHaveURL('/login');
    // … et la connexion ramène sur la page demandée
    await page.getByLabel('Adresse e-mail').fill(account.email);
    await page.getByLabel('Mot de passe').fill(account.password);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL('/tasks');
    await expect(page.getByText('Aucune tâche pour le moment')).toBeVisible();
  });

  test('E2E-16 : un mauvais mot de passe affiche un message sans ouvrir de session', async ({
    page,
  }, testInfo) => {
    // Compte jetable : les échecs comptent dans la limite de tentatives (5 par minute et par
    // e-mail), il ne faut pas bloquer les comptes de démo utilisés par les autres tests.
    const account = await signUp(page, 'Mot de passe oublié');
    await page.context().clearCookies();
    await page.goto('/login');
    await page.getByLabel('Adresse e-mail').fill(account.email);
    await page.getByLabel('Mot de passe').fill('pas-le-bon');
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(page.getByRole('alert')).toHaveText('Email ou mot de passe incorrect');
    await expect(page).toHaveURL('/login');
    await testInfo.attach('connexion-refusee', {
      body: await page.screenshot(),
      contentType: 'image/png',
    });

    // Champs vides : erreurs sous les champs, aucune requête envoyée
    await page.getByLabel('Adresse e-mail').fill('');
    await page.getByLabel('Mot de passe').fill('');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByLabel('Adresse e-mail')).toHaveAttribute('aria-invalid', 'true');
  });

  test('E2E-17 : modifier son nom depuis le profil', async ({ page }) => {
    await signUp(page, 'Avant');
    await page.goto('/profile');
    await expect(page.getByRole('heading', { level: 1, name: 'Mon profil' })).toBeVisible();

    await page.getByLabel('Nom').fill('Après');
    await page.getByRole('button', { name: 'Enregistrer' }).first().click();
    await expect(toast(page, 'Profil mis à jour')).toBeVisible();

    await page.reload();
    await expect(page.getByLabel('Nom')).toHaveValue('Après');
  });
});

test.describe('Projets, membres et attribution', () => {
  test('E2E-18 : créer un projet, ajouter un membre, qui le voit dans sa liste', async ({
    page,
    browser,
    isMobile,
  }, testInfo) => {
    const member = await otherUserPage(browser, testInfo);
    const bob = await signUp(member, 'Membre E2E');
    await signUp(page, 'Admin E2E');

    const name = uniqueTitle('Projet', testInfo.project.name);
    await createProject(page, name, isMobile);
    await addMember(page, bob.email, 'Membre E2E');
    await testInfo.attach('membres', { body: await page.screenshot(), contentType: 'image/png' });

    await member.goto('/projects');
    await expect(member.getByRole('link', { name }).first()).toBeVisible();
    await member.context().close();
  });

  test('E2E-19 : attribuer une tâche à un membre, qui la voit avec le filtre « Moi » (AN-05)', async ({
    page,
    browser,
    isMobile,
  }, testInfo) => {
    const member = await otherUserPage(browser, testInfo);
    const bob = await signUp(member, 'Responsable E2E');
    await signUp(page, 'Chef E2E');
    const project = uniqueTitle('Attribution', testInfo.project.name);
    await createProject(page, project, isMobile);
    await addMember(page, bob.email, 'Responsable E2E');

    // Création depuis la page Tâches, avec projet et responsable
    const title = uniqueTitle('Tâche attribuée', testInfo.project.name);
    await page.goto('/tasks');
    await page.getByRole('button', { name: 'Nouvelle tâche' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Nouvelle tâche' });
    await dialog.getByLabel('Titre').fill(title);
    await dialog.getByLabel('Projet').selectOption({ label: project });
    await expect(dialog.getByLabel('Responsable')).toContainText('Responsable E2E');
    await dialog.getByLabel('Responsable').selectOption({ label: 'Responsable E2E' });
    await dialog.getByRole('button', { name: 'Créer la tâche' }).click();
    await expect(dialog).toBeHidden();
    await expect(taskItem(page, title)).toContainText('Responsable : Responsable E2E');

    // Filtre par projet puis par membre : l'URL garde les deux
    await openAdvancedFilters(page, isMobile);
    await filtersBar(page).getByLabel('Projet').selectOption({ label: project });
    await expect(page).toHaveURL(/projectId=/);
    await filtersBar(page).getByLabel('Responsable').selectOption({ label: 'Responsable E2E' });
    await expect(page).toHaveURL(/assigneeId=/);
    await expect(taskItems(page)).toHaveCount(1);

    // Le responsable la retrouve avec « Moi »
    await member.goto('/tasks?assigneeId=me');
    await expect(taskItem(member, title)).toContainText(project);
    await member.context().close();
  });

  test('E2E-20 : un simple membre ne voit pas « Modifier » ni « Supprimer » sur la tâche d’un autre (AN-10)', async ({
    page,
    browser,
    isMobile,
  }, testInfo) => {
    const member = await otherUserPage(browser, testInfo);
    const bob = await signUp(member, 'Lecteur E2E');
    await signUp(page, 'Auteur E2E');
    const project = uniqueTitle('Droits', testInfo.project.name);
    await createProject(page, project, isMobile);
    await addMember(page, bob.email, 'Lecteur E2E');

    const title = uniqueTitle('Tâche de l’auteur', testInfo.project.name);
    await page.goto('/tasks');
    await page.getByRole('button', { name: 'Nouvelle tâche' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Nouvelle tâche' });
    await dialog.getByLabel('Titre').fill(title);
    await dialog.getByLabel('Projet').selectOption({ label: project });
    await dialog.getByRole('button', { name: 'Créer la tâche' }).click();
    await expect(taskItem(page, title).getByRole('button', { name: /Supprimer/ })).toBeVisible();

    await member.goto('/tasks');
    const item = taskItem(member, title);
    await expect(item).toBeVisible();
    await expect(item.getByRole('button')).toHaveCount(0);
    await expect(item.getByRole('combobox')).toHaveCount(0);
    await member.context().close();
  });
});

test.describe('Tableau de bord', () => {
  test('E2E-21 : compteurs et retards exacts, et un compteur ouvre la liste filtrée', async ({
    page,
  }, testInfo) => {
    await loginAs(page, 'alice');

    // Données de démo : 10 à faire, 3 en cours, 4 terminées, 3 en retard
    const counters = page.getByRole('region', { name: 'Tâches par statut' });
    await expect(counters.getByRole('link', { name: /À faire\s*10/ })).toBeVisible();
    await expect(counters.getByRole('link', { name: /En cours\s*3/ })).toBeVisible();
    await expect(counters.getByRole('link', { name: /Terminées\s*4/ })).toBeVisible();
    const overdue = page.getByRole('region', { name: 'En retard' });
    await expect(overdue.getByRole('listitem')).toHaveCount(3);
    await expect(overdue).toContainText('Renouveler le certificat SSL');
    await testInfo.attach('tableau-de-bord', {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });

    await counters.getByRole('link', { name: /À faire/ }).click();
    await expect(page).toHaveURL('/tasks?status=TODO');
    await expect(taskItems(page)).toHaveCount(10);
  });
});
