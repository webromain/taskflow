/**
 * Préparation des tests end-to-end (propriétaire : Romain).
 *
 *   docker compose exec -T backend npx tsx prisma/e2e-setup.ts
 *
 * 1. Recharge les données de démonstration (seed.ts : vide puis recrée la base ciblée).
 * 2. Affiche sur la DERNIÈRE ligne, en JSON, un jeton de session par utilisateur de démo :
 *    { "alice": "<jwt>", "bob": "<jwt>", ... }
 *
 * Les jetons permettent à Playwright de poser le cookie de session sans passer par l'écran
 * de connexion. Lancé par e2e/global-setup.ts. Refusé si NODE_ENV=production (comme le seed).
 */
import '../src/loadEnv';
import { PrismaClient } from '@prisma/client';
import { signSessionToken } from '../src/lib/jwt';
import { DEMO_USERS, seed } from './seed';

async function main() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET manquant');

  const prisma = new PrismaClient();
  try {
    await seed(prisma);
    const sessions: Record<string, string> = {};
    for (const u of DEMO_USERS) {
      const user = await prisma.user.findUniqueOrThrow({ where: { email: u.email } });
      sessions[u.key] = await signSessionToken(user.id, secret);
    }
    console.log(JSON.stringify(sessions));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
