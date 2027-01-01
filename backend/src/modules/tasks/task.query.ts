import type { Prisma } from '@prisma/client';
import type { TaskQuery, TaskSort } from '@taskflow/shared';
import { fromDateOnly } from '../../utils/serialize';
import { escapeLike } from '../users/user.rules';
import { accessibleTasksWhere } from './task.access';
import { dueSoonLimit } from './task.rules';

/**
 * Construction des requêtes Prisma de GET /api/tasks : fonctions PURES, testées unitairement.
 * Tous les filtres sont combinés en ET avec le périmètre de visibilité : impossible
 * d'obtenir une tâche invisible en jouant sur les filtres.
 */

/** Tâches en retard : échéance passée et non terminées. Réutilisable par le tableau de bord. */
export function overdueWhere(today: string): Prisma.TaskWhereInput {
  return { dueDate: { lt: fromDateOnly(today) }, status: { not: 'DONE' } };
}

/**
 * Complément EXACT de overdueWhere. On n'utilise pas { NOT: overdueWhere } : en SQL,
 * NOT (due_date < x AND …) vaut NULL quand due_date est NULL, ce qui exclurait à tort
 * les tâches sans échéance (bug détecté par IT-TASK-21).
 */
export function notOverdueWhere(today: string): Prisma.TaskWhereInput {
  return {
    OR: [{ dueDate: null }, { dueDate: { gte: fromDateOnly(today) } }, { status: 'DONE' }],
  };
}

/** Tâches à échéance proche : échéance entre aujourd'hui et aujourd'hui + DUE_SOON_DAYS, non terminées. */
export function dueSoonWhere(today: string): Prisma.TaskWhereInput {
  return {
    dueDate: { gte: fromDateOnly(today), lte: fromDateOnly(dueSoonLimit(today)) },
    status: { not: 'DONE' },
  };
}

type TaskFilters = Omit<TaskQuery, 'page' | 'pageSize' | 'sort'>;

export function buildTaskWhere(
  filters: TaskFilters,
  userId: string,
  today: string,
): Prisma.TaskWhereInput {
  const and: Prisma.TaskWhereInput[] = [accessibleTasksWhere(userId)];

  if (filters.status) and.push({ status: filters.status });
  if (filters.priority) and.push({ priority: filters.priority });
  if (filters.projectId) and.push({ projectId: filters.projectId });

  if (filters.assigneeId === 'me') and.push({ assigneeId: userId });
  else if (filters.assigneeId === 'none') and.push({ assigneeId: null });
  else if (filters.assigneeId) and.push({ assigneeId: filters.assigneeId });

  if (filters.dueFrom || filters.dueTo) {
    and.push({
      dueDate: {
        ...(filters.dueFrom ? { gte: fromDateOnly(filters.dueFrom) } : {}),
        ...(filters.dueTo ? { lte: fromDateOnly(filters.dueTo) } : {}),
      },
    });
  }

  if (filters.overdue === true) and.push(overdueWhere(today));
  if (filters.overdue === false) and.push(notOverdueWhere(today));

  // Les jokers de LIKE (% et _) sont échappés : « 100% » cherche littéralement « 100% » (AN-06).
  if (filters.q) and.push({ title: { contains: escapeLike(filters.q), mode: 'insensitive' } });

  return { AND: and };
}

/**
 * Tri : "-champ" = décroissant. Les tâches sans échéance passent toujours en dernier.
 * Un second critère (id) garantit un ordre stable entre deux pages.
 */
export function buildTaskOrderBy(sort: TaskSort): Prisma.TaskOrderByWithRelationInput[] {
  const desc = sort.startsWith('-');
  const field = (desc ? sort.slice(1) : sort) as 'dueDate' | 'priority' | 'createdAt' | 'updatedAt';
  const direction = desc ? 'desc' : 'asc';
  const primary: Prisma.TaskOrderByWithRelationInput =
    field === 'dueDate' ? { dueDate: { sort: direction, nulls: 'last' } } : { [field]: direction };
  return [primary, { id: 'asc' }];
}

/** skip / take Prisma pour une page donnée (page commence à 1). */
export function paginate(page: number, pageSize: number) {
  return { skip: (page - 1) * pageSize, take: pageSize };
}
