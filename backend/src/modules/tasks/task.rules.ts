import { DUE_SOON_DAYS, type ProjectRole, type TaskStatus } from '@taskflow/shared';

/**
 * Règles métier des tâches : fonctions PURES (aucun accès à la base), testées unitairement.
 * Les dates sans heure sont manipulées en "AAAA-MM-JJ" (UTC), ce qui permet de les comparer
 * directement comme des chaînes.
 */

/** Date du jour "AAAA-MM-JJ" (UTC). `now` est injectable pour les tests. */
export function todayDateOnly(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Ajoute `days` jours à une date "AAAA-MM-JJ". */
export function addDays(dateOnly: string, days: number): string {
  const d = new Date(`${dateOnly}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Borne haute de la fenêtre « échéance proche » : aujourd'hui + DUE_SOON_DAYS (incluse). */
export function dueSoonLimit(today: string): string {
  return addDays(today, DUE_SOON_DAYS);
}

interface DueInfo {
  /** "AAAA-MM-JJ" ou null */
  dueDate: string | null;
  status: TaskStatus;
}

/** En retard = échéance strictement passée ET statut ≠ DONE. Une tâche due aujourd'hui n'est pas en retard. */
export function isOverdue({ dueDate, status }: DueInfo, today: string = todayDateOnly()): boolean {
  return status !== 'DONE' && dueDate !== null && dueDate < today;
}

/** Échéance proche = échéance entre aujourd'hui et aujourd'hui + DUE_SOON_DAYS (inclus) ET statut ≠ DONE. */
export function isDueSoon({ dueDate, status }: DueInfo, today: string = todayDateOnly()): boolean {
  return (
    status !== 'DONE' && dueDate !== null && dueDate >= today && dueDate <= dueSoonLimit(today)
  );
}

// ---------------------------------------------------------------------------
// Droits (voir docs/api.md §Tâches)
// ---------------------------------------------------------------------------

export interface TaskOwnership {
  creatorId: string;
  assigneeId: string | null;
  projectId: string | null;
}

/**
 * `role` = rôle de l'utilisateur dans le projet de la tâche (null s'il n'est pas membre
 * ou si la tâche est personnelle).
 */
export function canView(task: TaskOwnership, userId: string, role: ProjectRole | null): boolean {
  return (
    task.creatorId === userId ||
    task.assigneeId === userId ||
    (task.projectId !== null && role !== null)
  );
}

/** Modifier : créateur, responsable, ou ADMIN du projet. */
export function canEdit(task: TaskOwnership, userId: string, role: ProjectRole | null): boolean {
  return (
    task.creatorId === userId ||
    task.assigneeId === userId ||
    (task.projectId !== null && role === 'ADMIN')
  );
}

/** Supprimer : créateur, ou ADMIN du projet. */
export function canDelete(task: TaskOwnership, userId: string, role: ProjectRole | null): boolean {
  return task.creatorId === userId || (task.projectId !== null && role === 'ADMIN');
}

export type AssignmentCheck = { ok: true } | { ok: false; message: string };

/**
 * Responsable autorisé ?
 * - tâche personnelle : personne, ou le créateur lui-même ;
 * - tâche de projet : personne, ou un membre du projet.
 */
export function checkAssignment(
  task: { creatorId: string; projectId: string | null; assigneeId: string | null },
  assigneeIsProjectMember: boolean,
): AssignmentCheck {
  if (task.assigneeId === null) return { ok: true };
  if (task.projectId === null) {
    return task.assigneeId === task.creatorId
      ? { ok: true }
      : { ok: false, message: 'Une tâche personnelle ne peut être assignée qu’à son créateur' };
  }
  return assigneeIsProjectMember
    ? { ok: true }
    : { ok: false, message: 'Le responsable doit être membre du projet' };
}
