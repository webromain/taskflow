import { execFileSync } from 'node:child_process';

/**
 * Exécuté une fois avant tous les tests E2E :
 * recharge les données de démo et récupère un jeton de session par utilisateur.
 *
 * ⚠️ La base de l'application lancée par docker compose est remise à zéro (données de démo).
 */
export default function globalSetup() {
  const output = execFileSync(
    'docker',
    ['compose', 'exec', '-T', 'backend', 'npx', 'tsx', 'prisma/e2e-setup.ts'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
  );
  const lastLine = output.trim().split('\n').at(-1) ?? '';
  // Transmis aux workers Playwright via l'environnement (lu par e2e/fixtures.ts).
  process.env.E2E_SESSIONS = lastLine;
}
