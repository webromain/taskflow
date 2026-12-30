import type { AuthResponse, UpdateProfileInput, UserSummary } from '@taskflow/shared';
import { hashPassword, verifyPassword } from '../../lib/password';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { publicUserSelect, toPublicUser } from './user.dto';
import { assertStorableName, escapeLike, toEmailConflict, USER_SEARCH_LIMIT } from './user.rules';

/** Vérifie le mot de passe actuel, sinon 401. */
async function assertCurrentPassword(userId: string, currentPassword: string) {
  const { passwordHash } = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!(await verifyPassword(currentPassword, passwordHash))) {
    const message = 'Mot de passe actuel incorrect';
    // `details` permet au front de distinguer ce 401 d'une session expirée.
    throw new AppError(401, 'UNAUTHORIZED', message, [{ field: 'currentPassword', message }]);
  }
}

/** Modifie le profil. updateProfileSchema garantit que newPassword est accompagné de currentPassword. */
export async function updateProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<AuthResponse> {
  assertStorableName(input.name);
  if (input.currentPassword !== undefined) {
    await assertCurrentPassword(userId, input.currentPassword);
  }
  const passwordHash =
    input.newPassword !== undefined ? await hashPassword(input.newPassword) : undefined;

  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data: { name: input.name, email: input.email, passwordHash },
      select: publicUserSelect,
    });
    return { user: toPublicUser(user) };
  } catch (error) {
    throw toEmailConflict(error);
  }
}

/** Recherche sur le nom ou l'e-mail, sans tenir compte de la casse. */
export function searchUsers(search: string): Promise<UserSummary[]> {
  const matches = { contains: escapeLike(search), mode: 'insensitive' } as const;
  return prisma.user.findMany({
    where: { OR: [{ name: matches }, { email: matches }] },
    select: { id: true, name: true, email: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    take: USER_SEARCH_LIMIT,
  });
}
