import { useQuery } from '@tanstack/react-query';
import { getDashboard } from '../../api/dashboard';
import { queryKeys } from '../../api/queryKeys';

/**
 * Indicateurs du tableau de bord. Rafraîchis à chaque retour sur la page et après toute écriture
 * sur une tâche (invalidation de queryKeys.dashboard dans features/tasks/useTasks).
 */
export function useDashboard() {
  return useQuery({ queryKey: queryKeys.dashboard, queryFn: getDashboard });
}
