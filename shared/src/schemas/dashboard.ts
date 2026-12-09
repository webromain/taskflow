import type { TaskStatus } from '../constants';
import type { TaskDto } from './task';

/**
 * GET /api/dashboard : calculé sur les tâches accessibles à l'utilisateur
 * (même périmètre que GET /api/tasks).
 */
export interface DashboardDto {
  counts: Record<TaskStatus, number>;
  /** Tâches non terminées dont l'échéance est passée (triées par échéance croissante). */
  overdue: TaskDto[];
  /** Tâches non terminées dont l'échéance tombe dans les DUE_SOON_DAYS prochains jours. */
  dueSoon: TaskDto[];
}
