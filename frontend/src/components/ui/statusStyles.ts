import type { TaskStatus } from '@taskflow/shared';

/** Aplat + couleur de texte de chaque statut. */
export const STATUS_FILL: Record<TaskStatus, string> = {
  TODO: 'bg-todo text-todo-ink',
  IN_PROGRESS: 'bg-doing text-doing-ink',
  DONE: 'bg-done text-done-ink',
};
