import { randomUUID } from 'node:crypto';
import type { AuthResponse, LoginInput, RegisterInput } from '@taskflow/shared';
import { hashPassword, verifyPassword } from '../../lib/password';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { publicUserSelect, toPublicUser } from '../users/user.dto';
import { assertStorableName, toEmailConflict } from '../users/user.rules';

/** Crée le compte. E-mail déjà utilisé (y compris par une inscription simultanée) → 409. */
export async function registerUser(input: RegisterInput): Promise<AuthResponse> {
  assertStorableName(input.name);
  const passwordHash = await hashPassword(input.password);
  try {
    const user = await prisma.user.create({
      data: { name: input.name, email: input.email, passwordHash },
      select: publicUserSelect,
    });
    return { user: toPublicUser(user) };
  } catch (error) {
    throw toEmailConflict(error);
  }
}

/**
 * Hash d'un mot de passe aléatoire, au même coût que les vrais. Comparé quand l'e-mail est
 * inconnu, pour que le temps de réponse ne révèle pas quels comptes existent.
 */
const decoyHash = hashPassword(randomUUID());

/** Vérifie les identifiants. Même erreur 401 pour un e-mail inconnu et un mauvais mot de passe. */
export async function authenticate({ email, password }: LoginInput): Promise<AuthResponse> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { ...publicUserSelect, passwordHash: true },
  });
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? (await decoyHash));
  if (!user || !passwordOk) {
    throw AppError.unauthorized('Email ou mot de passe incorrect');
  }
  return { user: toPublicUser(user) };
}

/** Utilisateur de la session en cours. */
export async function getSessionUser(userId: string): Promise<AuthResponse> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) throw AppError.unauthorized('Session invalide ou expirée');
  return { user: toPublicUser(user) };
}
