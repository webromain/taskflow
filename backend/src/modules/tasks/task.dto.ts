import type { Prisma } from '@prisma/client';
import type { ProjectRole, TaskDto } from '@taskflow/shared';
import { prisma } from '../../lib/prisma';
import { toDateOnly } from '../../utils/serialize';
import { canDelete, canEdit, isDueSoon, isOverdue } from './task.rules';

const userSummarySelect = { select: { id: true, name: true, email: true } } as const;

/** Relations à charger pour produire un TaskDto (à passer en `include` aux requêtes Prisma). */
export const taskDtoInclude = {
  project: { select: { id: true, name: true } },
  creator: userSummarySelect,
  assignee: userSummarySelect,
} satisfies Prisma.TaskInclude;

export type TaskWithRelations = Prisma.TaskGetPayload<{ include: typeof taskDtoInclude }>;

/** Utilisateur connecté et son rôle dans les projets des tâches renvoyées (pour canEdit / canDelete). */
export interface TaskViewer {
  userId: string;
  roles: ReadonlyMap<string, ProjectRole>;
}

/** Charge en UNE requête le rôle de l'utilisateur dans les projets des tâches données. */
export async function loadViewer(
  userId: string,
  tasks: readonly { projectId: string | null }[],
): Promise<TaskViewer> {
  const projectIds = [...new Set(tasks.map((t) => t.projectId).filter((id) => id !== null))];
  const memberships =
    projectIds.length === 0
      ? []
      : await prisma.projectMember.findMany({
          where: { userId, projectId: { in: projectIds } },
          select: { projectId: true, role: true },
        });
  return { userId, roles: new Map(memberships.map((m) => [m.projectId, m.role])) };
}

/** Tâche Prisma → réponse JSON. isOverdue / isDueSoon sont calculés par rapport à `today`. */
export function toTaskDto(task: TaskWithRelations, today: string, viewer: TaskViewer): TaskDto {
  const dueDate = toDateOnly(task.dueDate);
  const role = task.projectId ? (viewer.roles.get(task.projectId) ?? null) : null;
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
    canEdit: canEdit(task, viewer.userId, role),
    canDelete: canDelete(task, viewer.userId, role),
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

/** Plusieurs tâches → réponses JSON, avec une seule requête pour les rôles. */
export async function toTaskDtos(
  tasks: TaskWithRelations[],
  today: string,
  userId: string,
): Promise<TaskDto[]> {
  const viewer = await loadViewer(userId, tasks);
  return tasks.map((t) => toTaskDto(t, today, viewer));
}
