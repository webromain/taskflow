import type { Prisma } from '@prisma/client';
import type {
  CreateTaskInput,
  Paginated,
  TaskDto,
  TaskQuery,
  UpdateTaskInput,
} from '@taskflow/shared';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { fromDateOnly } from '../../utils/serialize';
import { getProjectRole } from '../projects/project.policy';
import { accessibleTasksWhere } from './task.access';
import {
  loadViewer,
  taskDtoInclude,
  toTaskDto,
  toTaskDtos,
  type TaskWithRelations,
} from './task.dto';
import { buildTaskOrderBy, buildTaskWhere, paginate } from './task.query';
import { canDelete, canEdit, checkAssignment, todayDateOnly } from './task.rules';

/**
 * Accès aux données des tâches. Conventions d'erreur (docs/api.md) :
 * - tâche inexistante OU invisible → 404 (on ne révèle pas son existence) ;
 * - visible mais action interdite → 403 ;
 * - projet dont on n'est pas membre → 403 ;
 * - responsable non autorisé → 400.
 */

export async function listTasks(userId: string, query: TaskQuery): Promise<Paginated<TaskDto>> {
  const today = todayDateOnly();
  const { page, pageSize, sort, ...filters } = query;
  const where = buildTaskWhere(filters, userId, today);

  const [items, total] = await prisma.$transaction([
    prisma.task.findMany({
      where,
      orderBy: buildTaskOrderBy(sort),
      ...paginate(page, pageSize),
      include: taskDtoInclude,
    }),
    prisma.task.count({ where }),
  ]);

  return { items: await toTaskDtos(items, today, userId), total, page, pageSize };
}

/** Une tâche → réponse JSON, avec les droits de l'utilisateur connecté. */
async function toDto(task: TaskWithRelations, userId: string): Promise<TaskDto> {
  return toTaskDto(task, todayDateOnly(), await loadViewer(userId, [task]));
}

/** Charge une tâche visible par l'utilisateur, sinon 404. */
async function findVisibleTask(userId: string, id: string) {
  const task = await prisma.task.findFirst({
    where: { AND: [{ id }, accessibleTasksWhere(userId)] },
    include: taskDtoInclude,
  });
  if (!task) throw AppError.notFound('Tâche introuvable');
  return task;
}

export async function getTask(userId: string, id: string): Promise<TaskDto> {
  return toDto(await findVisibleTask(userId, id), userId);
}

async function isMember(tx: Prisma.TransactionClient, userId: string, projectId: string) {
  const membership = await tx.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { userId: true },
  });
  return membership !== null;
}

/**
 * Vérifie l'appartenance au projet cible (403) puis le responsable (400), DANS la transaction
 * qui écrit la tâche.
 *
 * Le projet est d'abord verrouillé en lecture partagée (FOR SHARE). Retirer un membre prend un
 * verrou exclusif sur ce même projet (lockProjectForMember) : les deux opérations passent donc
 * l'une après l'autre. Sans ce verrou, un membre retiré à l'instant où on lui assigne une tâche
 * pouvait en rester responsable (AN-07).
 */
async function assertProjectAndAssignee(
  tx: Prisma.TransactionClient,
  userId: string,
  target: { creatorId: string; projectId: string | null; assigneeId: string | null },
  projectChanged: boolean,
) {
  if (target.projectId !== null) {
    await tx.$queryRaw`SELECT "id" FROM "Project" WHERE "id" = ${target.projectId} FOR SHARE`;
  }
  if (
    target.projectId !== null &&
    projectChanged &&
    !(await isMember(tx, userId, target.projectId))
  ) {
    throw AppError.forbidden('Vous n’êtes pas membre de ce projet');
  }
  const assigneeIsMember =
    target.projectId !== null && target.assigneeId !== null
      ? await isMember(tx, target.assigneeId, target.projectId)
      : false;
  const check = checkAssignment(target, assigneeIsMember);
  if (!check.ok) {
    throw AppError.badRequest(check.message, [{ field: 'assigneeId', message: check.message }]);
  }
}

export async function createTask(userId: string, input: CreateTaskInput): Promise<TaskDto> {
  const projectId = input.projectId ?? null;
  const assigneeId = input.assigneeId ?? null;

  const task = await prisma.$transaction(async (tx) => {
    await assertProjectAndAssignee(tx, userId, { creatorId: userId, projectId, assigneeId }, true);
    return tx.task.create({
      data: {
        title: input.title,
        description: input.description ?? null,
        priority: input.priority,
        status: input.status,
        dueDate: fromDateOnly(input.dueDate ?? null),
        projectId,
        assigneeId,
        creatorId: userId,
      },
      include: taskDtoInclude,
    });
  });
  return toDto(task, userId);
}

export async function updateTask(
  userId: string,
  id: string,
  input: UpdateTaskInput,
): Promise<TaskDto> {
  const existing = await findVisibleTask(userId, id);
  const role = existing.projectId ? await getProjectRole(userId, existing.projectId) : null;
  if (!canEdit(existing, userId, role)) {
    throw AppError.forbidden('Vous ne pouvez pas modifier cette tâche');
  }

  const target = {
    creatorId: existing.creatorId,
    projectId: input.projectId !== undefined ? input.projectId : existing.projectId,
    assigneeId: input.assigneeId !== undefined ? input.assigneeId : existing.assigneeId,
  };

  const task = await prisma.$transaction(async (tx) => {
    if (input.projectId !== undefined || input.assigneeId !== undefined) {
      await assertProjectAndAssignee(tx, userId, target, target.projectId !== existing.projectId);
    }
    return tx.task.update({
      where: { id },
      data: {
        title: input.title,
        description: input.description,
        priority: input.priority,
        status: input.status,
        dueDate: fromDateOnly(input.dueDate),
        projectId: input.projectId,
        assigneeId: input.assigneeId,
      },
      include: taskDtoInclude,
    });
  });
  return toDto(task, userId);
}

export async function deleteTask(userId: string, id: string): Promise<void> {
  const existing = await findVisibleTask(userId, id);
  const role = existing.projectId ? await getProjectRole(userId, existing.projectId) : null;
  if (!canDelete(existing, userId, role)) {
    throw AppError.forbidden('Vous ne pouvez pas supprimer cette tâche');
  }
  await prisma.task.delete({ where: { id } });
}
