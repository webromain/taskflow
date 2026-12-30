import type { Prisma } from '@prisma/client';
import type { ProjectRole } from '@taskflow/shared';
import { AppError } from '../../utils/AppError';
import { canManageProject } from './project.rules';

/** Même message que le projet n'existe pas ou qu'il soit invisible (on ne révèle pas son existence). */
export const projectNotFound = () => AppError.notFound('Projet introuvable');

/**
 * À appeler en PREMIER dans toute transaction qui modifie un projet ou ses membres.
 *
 * 1. Verrouille la ligne du projet : les écritures concurrentes sur un même projet passent l'une
 *    après l'autre. Sans ce verrou, deux admins qui partent en même temps verraient chacun
 *    « il reste l'autre » et le projet se retrouverait sans administrateur.
 * 2. Lit ensuite le rôle de l'utilisateur : il est donc à jour, même si un autre admin vient de le
 *    rétrograder ou de le retirer pendant l'attente du verrou.
 *
 * FOR NO KEY UPDATE (et non FOR UPDATE) : ne bloque pas les écritures de tâches, dont la clé
 * étrangère vers le projet prend un verrou FOR KEY SHARE. On évite ainsi des interblocages.
 */
export async function lockProjectForMember(
  tx: Prisma.TransactionClient,
  userId: string,
  projectId: string,
): Promise<ProjectRole> {
  await tx.$queryRaw`SELECT "id" FROM "Project" WHERE "id" = ${projectId} FOR NO KEY UPDATE`;
  const membership = await tx.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { role: true },
  });
  if (!membership) throw projectNotFound();
  return membership.role;
}

/** Idem, mais réservé aux ADMIN : 404 si non membre, 403 si simple membre. */
export async function lockProjectForAdmin(
  tx: Prisma.TransactionClient,
  userId: string,
  projectId: string,
): Promise<void> {
  const role = await lockProjectForMember(tx, userId, projectId);
  if (!canManageProject(role)) {
    throw AppError.forbidden('Seul un administrateur du projet peut faire cette action');
  }
}
