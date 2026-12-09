import type { Prisma } from '@prisma/client';

/**
 * Périmètre de visibilité des tâches : une tâche est visible par un utilisateur si
 * - il l'a créée, OU
 * - elle lui est assignée, OU
 * - elle appartient à un projet dont il est membre.
 *
 * Utilisé par GET /api/tasks (Romain) ET GET /api/dashboard (Nicolas),
 * pour que les compteurs du tableau de bord correspondent toujours à la liste.
 */
export function accessibleTasksWhere(userId: string): Prisma.TaskWhereInput {
  return {
    OR: [
      { creatorId: userId },
      { assigneeId: userId },
      { project: { members: { some: { userId } } } },
    ],
  };
}
