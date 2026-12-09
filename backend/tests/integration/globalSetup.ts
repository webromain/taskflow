import { execSync } from 'node:child_process';

/** Applique les migrations sur la base de test avant toute la suite d'intégration. */
export default function setup() {
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env });
}
