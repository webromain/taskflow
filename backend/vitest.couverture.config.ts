import { defineConfig } from 'vitest/config';
import unit from './vitest.config';
import integration from './vitest.integration.config';

// Couverture réunie : tests unitaires ET d'intégration (les services ne sont exécutés que par l'intégration).
export default defineConfig({
  ...integration,
  test: {
    ...integration.test,
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    coverage: unit.test!.coverage,
  },
});
