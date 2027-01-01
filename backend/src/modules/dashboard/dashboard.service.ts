import { Prisma } from '@prisma/client';
import type { DashboardDto } from '@taskflow/shared';
import { prisma } from '../../lib/prisma';
import { accessibleTasksWhere } from '../tasks/task.access';
import { taskDtoInclude, toTaskDtos } from '../tasks/task.dto';
import { buildTaskOrderBy, dueSoonWhere, overdueWhere } from '../tasks/task.query';
import { todayDateOnly } from '../tasks/task.rules';

/**
 * Indicateurs du tableau de bord, sur le même périmètre et avec les mêmes règles que GET /api/tasks.
 * Les trois lectures partagent le même instantané de la base (REPEATABLE READ) : une tâche modifiée
 * au même moment ne peut pas être comptée « Terminée » et figurer encore parmi les retards.
 */
export async function getDashboard(userId: string): Promise<DashboardDto> {
  const today = todayDateOnly();
  const accessible = accessibleTasksWhere(userId);
  // Même tri que GET /api/tasks?sort=dueDate (l'id départage les échéances identiques).
  const orderBy = buildTaskOrderBy('dueDate');

  const [groups, overdue, dueSoon] = await prisma.$transaction(
    [
      prisma.task.groupBy({
        by: ['status'],
        where: accessible,
        orderBy: { status: 'asc' },
        _count: { _all: true },
      }),
      prisma.task.findMany({
        where: { AND: [accessible, overdueWhere(today)] },
        orderBy,
        include: taskDtoInclude,
      }),
      prisma.task.findMany({
        where: { AND: [accessible, dueSoonWhere(today)] },
        orderBy,
        include: taskDtoInclude,
      }),
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );

  // groupBy ne renvoie pas les statuts sans tâche : ils valent 0.
  const counts: DashboardDto['counts'] = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
  for (const group of groups) counts[group.status] = group._count._all;

  return {
    counts,
    overdue: await toTaskDtos(overdue, today, userId),
    dueSoon: await toTaskDtos(dueSoon, today, userId),
  };
}
