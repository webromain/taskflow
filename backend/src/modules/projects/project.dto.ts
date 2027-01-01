import type { Prisma } from '@prisma/client';
import type {
  MemberDto,
  ProjectDetailDto,
  ProjectDto,
  ProjectRole,
  TaskStatus,
} from '@taskflow/shared';
import { toDateOnly } from '../../utils/serialize';

/** Relations à charger pour produire un MemberDto. */
export const memberInclude = {
  user: { select: { id: true, name: true, email: true } },
} satisfies Prisma.ProjectMemberInclude;

export type MemberWithUser = Prisma.ProjectMemberGetPayload<{ include: typeof memberInclude }>;

/** Ordre d'arrivée dans le projet (id en second critère : ordre stable). */
export const memberOrderBy = [
  { joinedAt: 'asc' },
  { id: 'asc' },
] satisfies Prisma.ProjectMemberOrderByWithRelationInput[];

/** Relations à charger pour produire un ProjectDto. */
export const projectInclude = {
  _count: { select: { members: true } },
} satisfies Prisma.ProjectInclude;

export type ProjectWithCount = Prisma.ProjectGetPayload<{ include: typeof projectInclude }>;

export type TaskCounts = Record<TaskStatus, number>;

export const emptyTaskCounts = (): TaskCounts => ({ TODO: 0, IN_PROGRESS: 0, DONE: 0 });

/** Résultat d'un groupBy (projet, statut) → compteurs par projet, avec 0 pour les statuts absents. */
export function groupTaskCounts(
  rows: { projectId: string | null; status: TaskStatus; _count: { _all: number } }[],
): Map<string, TaskCounts> {
  const byProject = new Map<string, TaskCounts>();
  for (const row of rows) {
    if (row.projectId === null) continue;
    const counts = byProject.get(row.projectId) ?? emptyTaskCounts();
    counts[row.status] = row._count._all;
    byProject.set(row.projectId, counts);
  }
  return byProject;
}

export function toMemberDto(member: MemberWithUser): MemberDto {
  return {
    userId: member.user.id,
    name: member.user.name,
    email: member.user.email,
    role: member.role,
    joinedAt: member.joinedAt.toISOString(),
  };
}

export function toProjectDto(
  project: ProjectWithCount,
  myRole: ProjectRole,
  taskCounts: TaskCounts = emptyTaskCounts(),
): ProjectDto {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    endDate: toDateOnly(project.endDate),
    myRole,
    memberCount: project._count.members,
    taskCounts,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export function toProjectDetailDto(
  project: ProjectDto,
  members: MemberWithUser[],
): ProjectDetailDto {
  return { ...project, members: members.map(toMemberDto) };
}
