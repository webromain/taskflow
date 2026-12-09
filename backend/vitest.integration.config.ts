import path from 'node:path';
import dotenv from 'dotenv';
import { defineConfig } from 'vitest/config';

// Tests d'intégration : base PostgreSQL de test dédiée (jamais la base de dev).
dotenv.config({ path: path.resolve(import.meta.dirname, '../.env'), quiet: true });

const testDbUrl = process.env.DATABASE_URL_TEST;
if (!testDbUrl) {
  throw new Error('DATABASE_URL_TEST manquante (voir .env.example)');
}
// Garde-fou : on refuse de lancer les tests sur une base qui n'est pas une base de test.
if (!new URL(testDbUrl).pathname.includes('test')) {
  throw new Error('DATABASE_URL_TEST doit pointer vers une base dont le nom contient "test"');
}
process.env.DATABASE_URL = testDbUrl;

export default defineConfig({
  test: {
    include: ['tests/integration/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['tests/integration/globalSetup.ts'],
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDbUrl,
      JWT_SECRET: 'test-secret-uniquement-pour-les-tests-automatises',
    },
  },
});
