import { DUE_SOON_DAYS, type TaskStatus } from '@taskflow/shared';
import { filtersToSearchParams, type TaskFilters } from '../tasks/taskFilters';

const tasksUrl = (filters: TaskFilters) => `/tasks?${filtersToSearchParams(filters)}`;

export const statusTasksUrl = (status: TaskStatus) => tasksUrl({ status });

export const overdueTasksUrl = () => tasksUrl({ overdue: true, sort: 'dueDate' });

/**
 * Même fenêtre que le serveur : d'aujourd'hui (date UTC) à aujourd'hui + DUE_SOON_DAYS inclus.
 * GET /tasks ne sait pas exclure un statut : la liste ouverte montre aussi les tâches terminées
 * de la période. `now` est injectable pour les tests.
 */
export function dueSoonTasksUrl(now: Date = new Date()): string {
  const limit = new Date(now);
  limit.setUTCDate(limit.getUTCDate() + DUE_SOON_DAYS);
  return tasksUrl({
    dueFrom: now.toISOString().slice(0, 10),
    dueTo: limit.toISOString().slice(0, 10),
    sort: 'dueDate',
  });
}
