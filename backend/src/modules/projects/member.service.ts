import { Prisma } from '@prisma/client';
import type { AddMemberInput, MemberDto, ProjectRole } from '@taskflow/shared';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { lockProjectForAdmin, lockProjectForMember, projectNotFound } from './project.access';
import { memberInclude, memberOrderBy, toMemberDto } from './project.dto';
import { isProjectMember } from './project.policy';
import { canRemoveMember, leavesNoAdmin } from './project.rules';

/**
 * Membres d'un projet. Conventions d'erreur (docs/api.md) :
 * - projet dont on n'est pas membre → 404 ; membre sans le rôle ADMIN → 403 ;
 * - utilisateur ou membre inconnu → 404 ;
 * - déjà membre, ou opération qui laisserait le projet sans administrateur → 409.
 */

const ALREADY_MEMBER_MESSAGE = 'Cet utilisateur est déjà membre du projet';

/** Erreur rattachée au champ e-mail, pour que le front l'affiche au bon endroit. */
const emailError = (status: 404 | 409, code: string, message: string) =>
  new AppError(status, code, message, [{ field: 'email', message }]);

export async function listMembers(userId: string, projectId: string): Promise<MemberDto[]> {
  if (!(await isProjectMember(userId, projectId))) throw projectNotFound();
  const members = await prisma.projectMember.findMany({
    where: { projectId },
    include: memberInclude,
    orderBy: memberOrderBy,
  });
  return members.map(toMemberDto);
}

export async function addMember(
  userId: string,
  projectId: string,
  input: AddMemberInput,
): Promise<MemberDto> {
  try {
    return await prisma.$transaction(async (tx) => {
      await lockProjectForAdmin(tx, userId, projectId);
      const user = await tx.user.findUnique({
        where: { email: input.email },
        select: { id: true },
      });
      if (!user) {
        throw emailError(404, 'NOT_FOUND', 'Aucun utilisateur n’a cette adresse e-mail');
      }
      const member = await tx.projectMember.create({
        data: { projectId, userId: user.id, role: input.role },
        include: memberInclude,
      });
      return toMemberDto(member);
    });
  } catch (error) {
    // La contrainte UNIQUE(projectId, userId) tranche, y compris si deux ajouts sont simultanés.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw emailError(409, 'CONFLICT', ALREADY_MEMBER_MESSAGE);
    }
    throw error;
  }
}

/**
 * Charge le membre visé et refuse (409) l'opération si elle retire le dernier administrateur.
 * À appeler sous le verrou du projet : le nombre d'admins ne peut plus changer ensuite.
 */
async function assertKeepsAdmin(
  tx: Prisma.TransactionClient,
  projectId: string,
  targetId: string,
  nextRole: ProjectRole | null,
) {
  const target = await tx.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: targetId } },
    select: { role: true },
  });
  if (!target) throw AppError.notFound('Cet utilisateur n’est pas membre du projet');

  const adminCount = await tx.projectMember.count({ where: { projectId, role: 'ADMIN' } });
  if (leavesNoAdmin(target.role, nextRole, adminCount)) {
    throw AppError.conflict(
      'Le projet doit garder au moins un administrateur. Nommez d’abord un autre administrateur.',
    );
  }
}

export async function updateMemberRole(
  userId: string,
  projectId: string,
  targetId: string,
  role: ProjectRole,
): Promise<MemberDto> {
  return prisma.$transaction(async (tx) => {
    await lockProjectForAdmin(tx, userId, projectId);
    await assertKeepsAdmin(tx, projectId, targetId, role);
    const member = await tx.projectMember.update({
      where: { projectId_userId: { projectId, userId: targetId } },
      data: { role },
      include: memberInclude,
    });
    return toMemberDto(member);
  });
}

/**
 * Retire un membre (ADMIN) ou quitte le projet (soi-même). Ses tâches de CE projet sont
 * désassignées dans la même transaction : un responsable est toujours membre du projet, et un
 * ancien membre ne doit pas garder l'accès à une tâche parce qu'elle lui est assignée.
 */
export async function removeMember(
  userId: string,
  projectId: string,
  targetId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const role = await lockProjectForMember(tx, userId, projectId);
    if (!canRemoveMember({ userId, role }, targetId)) {
      throw AppError.forbidden('Seul un administrateur du projet peut retirer un autre membre');
    }
    await assertKeepsAdmin(tx, projectId, targetId, null);
    await tx.task.updateMany({
      where: { projectId, assigneeId: targetId },
      data: { assigneeId: null },
    });
    await tx.projectMember.delete({
      where: { projectId_userId: { projectId, userId: targetId } },
    });
  });
}
