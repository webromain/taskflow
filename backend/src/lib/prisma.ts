import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

/** Vérifie que la base répond (utilisé par /api/health). */
export async function checkDatabase(): Promise<boolean> {
  await prisma.$queryRaw`SELECT 1`;
  return true;
}
