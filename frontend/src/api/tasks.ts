import type {
  CreateTaskInput,
  Paginated,
  TaskDto,
  TaskQuery,
  UpdateTaskInput,
} from '@taskflow/shared';
import { apiFetch } from './client';

/** Filtres acceptés par GET /api/tasks (tous facultatifs). */
export type TaskListParams = Partial<TaskQuery>;

/** Construit la query string en ignorant les valeurs vides. */
export function toQueryString(params: TaskListParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export function listTasks(params: TaskListParams = {}) {
  return apiFetch<Paginated<TaskDto>>(`/tasks${toQueryString(params)}`);
}

export function getTask(id: string) {
  return apiFetch<TaskDto>(`/tasks/${encodeURIComponent(id)}`);
}

export function createTask(input: Partial<CreateTaskInput> & { title: string }) {
  return apiFetch<TaskDto>('/tasks', { method: 'POST', body: JSON.stringify(input) });
}

export function updateTask(id: string, input: UpdateTaskInput) {
  return apiFetch<TaskDto>(`/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function deleteTask(id: string) {
  return apiFetch<void>(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
