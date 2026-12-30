import type { Prisma } from '@prisma/client';
import type { PublicUser } from '@taskflow/shared';

/** Colonnes lues pour produire un PublicUser : passwordHash n'est jamais chargé. */
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

type PublicUserRow = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

/** Utilisateur Prisma → réponse JSON. Les champs sont recopiés un par un, sans rien d'autre. */
export function toPublicUser(user: PublicUserRow): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
  };
}
