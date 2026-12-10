import type { Prisma } from '@prisma/client';
import type { TaskDto } from '@taskflow/shared';
import { toDateOnly } from '../../utils/serialize';
import { isDueSoon, isOverdue } from './task.rules';

const userSummarySelect = { select: { id: true, name: true, email: true } } as const;

/** Relations à charger pour produire un TaskDto (à passer en `include` aux requêtes Prisma). */
export const taskDtoInclude = {
  project: { select: { id: true, name: true } },
  creator: userSummarySelect,
  assignee: userSummarySelect,
} satisfies Prisma.TaskInclude;

export type TaskWithRelations = Prisma.TaskGetPayload<{ include: typeof taskDtoInclude }>;

/** Tâche Prisma → réponse JSON. isOverdue / isDueSoon sont calculés par rapport à `today`. */
export function toTaskDto(task: TaskWithRelations, today: string): TaskDto {
  const dueDate = toDateOnly(task.dueDate);
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    priority: task.priority,
    status: task.status,
    dueDate,
    isOverdue: isOverdue({ dueDate, status: task.status }, today),
    isDueSoon: isDueSoon({ dueDate, status: task.status }, today),
    project: task.project,
    creator: task.creator,
    assignee: task.assignee,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}
