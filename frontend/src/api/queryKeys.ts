import type { TaskQuery } from '@taskflow/shared';

/**
 * Clés React Query partagées (convention commune).
 * RÈGLE : toute création / modification / suppression de tâche invalide
 *   queryKeys.tasks.all ET queryKeys.dashboard
 * pour que la liste et le tableau de bord se mettent à jour sans recharger.
 */
export const queryKeys = {
  health: ['health'] as const,
  me: ['me'] as const,
  tasks: {
    all: ['tasks'] as const,
    list: (filters: Partial<TaskQuery>) => ['tasks', 'list', filters] as const,
    detail: (id: string) => ['tasks', 'detail', id] as const,
  },
  projects: {
    all: ['projects'] as const,
    detail: (id: string) => ['projects', 'detail', id] as const,
    members: (id: string) => ['projects', 'detail', id, 'members'] as const,
  },
  dashboard: ['dashboard'] as const,
};
