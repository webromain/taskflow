import { execFileSync } from 'node:child_process';

/**
 * Exécuté une fois avant tous les tests E2E : recharge les données de démo
 * (backend/prisma/seed.ts) dans la base de l'application lancée par docker compose.
 *
 * ⚠️ Cette base est remise à zéro.
 */
export default function globalSetup() {
  execFileSync('docker', ['compose', 'exec', '-T', 'backend', 'npx', 'tsx', 'prisma/seed.ts'], {
    stdio: ['ignore', 'inherit', 'inherit'],
  });
}
