import { defineConfig } from 'vitest/config';

// Tests unitaires : aucune base de données requise.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts', 'src/loadEnv.ts'],
      reporter: ['text', 'html', 'json-summary'],
    },
  },
});
