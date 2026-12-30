import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateTaskInput } from '@taskflow/shared';
import { queryKeys } from '../../api/queryKeys';
import {
  createTask,
  deleteTask,
  listTasks,
  updateTask,
  type TaskListParams,
} from '../../api/tasks';

/** Liste paginée. Les données précédentes restent affichées pendant le chargement d'une autre page. */
export function useTaskList(params: TaskListParams) {
  return useQuery({
    queryKey: queryKeys.tasks.list(params),
    queryFn: () => listTasks(params),
    placeholderData: keepPreviousData,
  });
}

/** Après toute écriture : la liste ET le tableau de bord sont rafraîchis (convention de queryKeys). */
function useInvalidateTasks() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
    ]);
}

export function useCreateTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({ mutationFn: createTask, onSuccess: invalidate });
}

export function useUpdateTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateTaskInput }) => updateTask(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({ mutationFn: deleteTask, onSuccess: invalidate });
}
