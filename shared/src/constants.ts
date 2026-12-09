/** Règles métier partagées entre le front et le back (une seule source de vérité). */

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt ignore tout ce qui dépasse 72 octets. */
export const PASSWORD_MAX_LENGTH = 72;
export const TASK_TITLE_MAX_LENGTH = 120;
export const TASK_DESCRIPTION_MAX_LENGTH = 2000;
/** Une tâche est « proche de l'échéance » si elle arrive à terme dans ce nombre de jours. */
export const DUE_SOON_DAYS = 3;

export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'DONE'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'À faire',
  IN_PROGRESS: 'En cours',
  DONE: 'Terminée',
};

export const TASK_PRIORITIES = ['LOW', 'NORMAL', 'HIGH'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: 'Basse',
  NORMAL: 'Normale',
  HIGH: 'Élevée',
};

export const PROJECT_ROLES = ['ADMIN', 'MEMBER'] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];
export const PROJECT_ROLE_LABELS: Record<ProjectRole, string> = {
  ADMIN: 'Administrateur',
  MEMBER: 'Membre',
};
