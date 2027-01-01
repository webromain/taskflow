import { defineConfig } from 'vitest/config';
import integration from './vitest.integration.config';

// Tests de sécurité : même base de test, mêmes garde-fous et mêmes migrations que l'intégration.
// Pas de mergeConfig : il ajouterait `include` à celui de l'intégration au lieu de le remplacer.
export default defineConfig({
  ...integration,
  test: {
    ...integration.test,
    include: ['tests/security/**/*.test.ts'],
    // Certains scénarios enchaînent des dizaines de requêtes et de hash bcrypt au coût réel :
    // les 5 s par défaut seraient trop justes sur une machine chargée.
    testTimeout: 20_000,
  },
});
