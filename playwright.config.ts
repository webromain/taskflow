import { defineConfig, devices } from '@playwright/test';

/**
 * Tests end-to-end : l'application doit tourner (docker compose up).
 * URL cible surchargeable via E2E_BASE_URL.
 * Avant les tests, e2e/global-setup.ts recharge les données de démo (la base est remise à zéro).
 */
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // json : résultats lus par npm run docs:tests (cahier de tests, captures des fiches)
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: 'rapports-tests/e2e.json' }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    locale: 'fr-FR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
