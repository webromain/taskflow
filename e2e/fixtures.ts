import type { Page } from '@playwright/test';

/** Utilisateurs de démo (backend/prisma/seed.ts). */
export type DemoUser = 'alice' | 'bob' | 'chloe' | 'david';

/*
 * Répartition des utilisateurs pour que les tests restent indépendants, même en parallèle :
 * - alice et david : lecture seule (les totaux de la démo restent vrais) ;
 * - bob : création / modification / suppression de tâches PERSONNELLES (invisibles des autres) ;
 * - chloe : pagination (crée ses propres tâches personnelles).
 */

function sessions(): Record<DemoUser, string> {
  const raw = process.env.E2E_SESSIONS;
  if (!raw) throw new Error('E2E_SESSIONS absent : e2e/global-setup.ts ne s’est pas exécuté');
  return JSON.parse(raw) as Record<DemoUser, string>;
}

/**
 * Ouvre une session en posant le cookie httpOnly signé par le backend.
 * À remplacer par un passage par l'écran /login quand l'authentification sera livrée.
 */
export async function loginAs(page: Page, user: DemoUser, baseURL: string) {
  await page.context().addCookies([
    {
      name: 'taskflow_session',
      value: sessions()[user],
      domain: new URL(baseURL).hostname,
      path: '/',
      httpOnly: true,
      sameSite: 'Strict',
    },
  ]);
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

export const tasksList = (page: Page) => page.getByRole('list', { name: 'Liste des tâches' });
export const taskItems = (page: Page) => page.getByTestId('task-item');
export const filtersBar = (page: Page) => page.getByRole('region', { name: 'Filtres des tâches' });
export const totalText = (page: Page) => page.locator('p[aria-live="polite"]');
