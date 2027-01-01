import { expect, type Browser, type Page, type TestInfo } from '@playwright/test';

/** Utilisateurs de démo (backend/prisma/seed.ts), tous avec le mot de passe DEMO_PASSWORD. */
export type DemoUser = 'alice' | 'bob' | 'chloe' | 'david';
export const DEMO_PASSWORD = 'Demo1234';

/*
 * Répartition des utilisateurs pour que les tests restent indépendants, même en parallèle :
 * - alice et david : lecture seule (les totaux de la démo restent vrais) ;
 * - bob : création / modification / suppression de tâches PERSONNELLES (invisibles des autres) ;
 * - chloe : pagination (crée ses propres tâches personnelles) ;
 * - comptes créés à la volée (signUp) : projets, membres, attribution.
 */

/** Connexion par le VRAI formulaire /login. */
export async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');
}

/** Connexion d'un utilisateur de démo. */
export function loginAs(page: Page, user: DemoUser) {
  return login(page, `${user}@taskflow.dev`, DEMO_PASSWORD);
}

export interface Account {
  name: string;
  email: string;
  password: string;
}

/** Crée un compte jetable par le formulaire d'inscription (la session est ouverte ensuite). */
export async function signUp(page: Page, name = 'Test E2E'): Promise<Account> {
  const unique = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const account = { name, email: `e2e-${unique}@example.com`, password: 'Motdepasse1' };
  await page.goto('/register');
  await page.getByLabel('Nom').fill(account.name);
  await page.getByLabel('Adresse e-mail').fill(account.email);
  await page.getByLabel(/^Mot de passe/).fill(account.password);
  await page.getByLabel('Confirmer le mot de passe').fill(account.password);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL('/');
  return account;
}

/** Deuxième navigateur indépendant (autre session), avec les réglages du projet Playwright en cours. */
export async function otherUserPage(browser: Browser, testInfo: TestInfo) {
  const context = await browser.newContext(testInfo.project.use);
  return context.newPage();
}

/** Titre unique par test et par projet Playwright (desktop / mobile) pour éviter les collisions. */
export function uniqueTitle(label: string, projectName: string) {
  return `${label} ${projectName} ${Date.now().toString(36)}`;
}

/** Sur mobile, les filtres avancés sont repliés derrière le bouton « Filtres ». */
export async function openAdvancedFilters(page: Page, isMobile: boolean) {
  if (!isMobile) return;
  const toggle = page.getByRole('button', { name: /^Filtres/ });
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
}

/** Ouvre le menu de navigation sur mobile (il est replié), puis suit le lien. */
export async function navigate(page: Page, link: string, isMobile: boolean) {
  if (isMobile) {
    await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    await page
      .getByRole('navigation', { name: 'Navigation mobile' })
      .getByRole('link', { name: link })
      .click();
  } else {
    await page
      .getByRole('navigation', { name: 'Navigation principale' })
      .getByRole('link', { name: link })
      .click();
  }
}

export const tasksList = (page: Page) => page.getByRole('list', { name: 'Liste des tâches' });
export const taskItems = (page: Page) => page.getByTestId('task-item');
export const taskItem = (page: Page, title: string) =>
  taskItems(page).filter({ has: page.getByRole('heading', { name: title, exact: true }) });
export const filtersBar = (page: Page) => page.getByRole('region', { name: 'Filtres des tâches' });
export const totalText = (page: Page) => page.locator('p[aria-live="polite"]');
export const toast = (page: Page, text: string) =>
  page.getByRole('status').filter({ hasText: text });
