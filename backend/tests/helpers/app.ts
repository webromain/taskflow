import { createApp, type AppDeps } from '../../src/app';
import { checkDatabase } from '../../src/lib/prisma';

/** Secret utilisé par les tests (défini dans vitest.integration.config.ts, valeur de repli pour les unitaires). */
export const TEST_JWT_SECRET =
  process.env.JWT_SECRET ?? 'test-secret-uniquement-pour-les-tests-automatises';

/** Application configurée pour les tests. Par défaut, la vraie base (intégration). */
export function makeTestApp(overrides: Partial<AppDeps> = {}) {
  return createApp({
    corsOrigin: 'http://localhost:5173',
    jwtSecret: TEST_JWT_SECRET,
    secureCookies: false,
    checkDb: checkDatabase,
    ...overrides,
  });
}
