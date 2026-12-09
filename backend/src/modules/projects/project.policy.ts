import type { ProjectRole } from '@taskflow/shared';
import { prisma } from '../../lib/prisma';

/**
 * Propriétaire : Nicolas. Utilisé aussi par Romain (droits sur les tâches de projet).
 * Signatures FIGÉES (contrat) : l'implémentation peut évoluer, pas les signatures.
 */

export async function getProjectRole(userId: string, projectId: string): Promise<ProjectRole | null> {
  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { role: true },
  });
  return membership?.role ?? null;
}

export async function isProjectMember(userId: string, projectId: string): Promise<boolean> {
  return (await getProjectRole(userId, projectId)) !== null;
}

export async function isProjectAdmin(userId: string, projectId: string): Promise<boolean> {
  return (await getProjectRole(userId, projectId)) === 'ADMIN';
}
