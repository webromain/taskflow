import type { ProjectRole } from '@taskflow/shared';

/**
 * Règles métier des projets : fonctions PURES (aucun accès à la base), testées unitairement.
 * Droits détaillés dans docs/api.md §Projets et §Membres.
 */

/** Modifier ou supprimer le projet, ajouter un membre, changer un rôle : ADMIN uniquement. */
export function canManageProject(role: ProjectRole): boolean {
  return role === 'ADMIN';
}

/** Retirer un membre : un ADMIN retire n'importe qui ; un MEMBER ne peut que quitter lui-même. */
export function canRemoveMember(actor: { userId: string; role: ProjectRole }, targetId: string) {
  return canManageProject(actor.role) || actor.userId === targetId;
}

/**
 * L'opération laisserait-elle le projet sans administrateur ?
 * `nextRole` = nouveau rôle du membre, ou null s'il est retiré du projet.
 */
export function leavesNoAdmin(
  currentRole: ProjectRole,
  nextRole: ProjectRole | null,
  adminCount: number,
): boolean {
  return currentRole === 'ADMIN' && nextRole !== 'ADMIN' && adminCount <= 1;
}
