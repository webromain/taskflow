import type {
  CreateProjectInput,
  ProjectDetailDto,
  ProjectDto,
  UpdateProjectInput,
} from '@taskflow/shared';
import { prisma } from '../../lib/prisma';
import { fromDateOnly } from '../../utils/serialize';
import { lockProjectForAdmin, projectNotFound } from './project.access';
import {
  groupTaskCounts,
  memberInclude,
  memberOrderBy,
  projectInclude,
  toProjectDetailDto,
  toProjectDto,
} from './project.dto';

/**
 * Accès aux données des projets. Conventions d'erreur (docs/api.md) :
 * - projet inexistant OU dont on n'est pas membre → 404, en lecture comme en écriture ;
 * - membre sans le rôle ADMIN → 403.
 */

/** Compteurs de tâches de plusieurs projets en UNE requête (pas de N+1). */
async function countTasks(projectIds: string[]) {
  const rows = await prisma.task.groupBy({
    by: ['projectId', 'status'],
    where: { projectId: { in: projectIds } },
    _count: { _all: true },
  });
  return groupTaskCounts(rows);
}

/** Mes projets, du plus récent au plus ancien. */
export async function listProjects(userId: string): Promise<ProjectDto[]> {
  const memberships = await prisma.projectMember.findMany({
    where: { userId },
    select: { role: true, project: { include: projectInclude } },
    orderBy: [{ project: { createdAt: 'desc' } }, { projectId: 'asc' }],
  });
  const counts = await countTasks(memberships.map((m) => m.project.id));
  return memberships.map((m) => toProjectDto(m.project, m.role, counts.get(m.project.id)));
}

export async function createProject(
  userId: string,
  input: CreateProjectInput,
): Promise<ProjectDto> {
  const project = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description ?? null,
      endDate: fromDateOnly(input.endDate ?? null),
      createdById: userId,
      members: { create: { userId, role: 'ADMIN' } },
    },
    include: projectInclude,
  });
  return toProjectDto(project, 'ADMIN');
}

export async function getProject(userId: string, id: string): Promise<ProjectDetailDto> {
  const project = await prisma.project.findFirst({
    where: { id, members: { some: { userId } } },
    include: { ...projectInclude, members: { include: memberInclude, orderBy: memberOrderBy } },
  });
  const me = project?.members.find((m) => m.userId === userId);
  if (!project || !me) throw projectNotFound();

  const counts = await countTasks([id]);
  return toProjectDetailDto(toProjectDto(project, me.role, counts.get(id)), project.members);
}

export async function updateProject(
  userId: string,
  id: string,
  input: UpdateProjectInput,
): Promise<ProjectDto> {
  const project = await prisma.$transaction(async (tx) => {
    await lockProjectForAdmin(tx, userId, id);
    return tx.project.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        endDate: fromDateOnly(input.endDate),
      },
      include: projectInclude,
    });
  });
  const counts = await countTasks([id]);
  return toProjectDto(project, 'ADMIN', counts.get(id));
}

/** Supprime le projet ; ses membres et ses tâches partent avec lui (onDelete: Cascade). */
export async function deleteProject(userId: string, id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await lockProjectForAdmin(tx, userId, id);
    await tx.project.delete({ where: { id } });
  });
}
