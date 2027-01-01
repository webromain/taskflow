import type { TaskDto, TaskStatus } from '@taskflow/shared';
import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button, ConfirmDialog, EmptyState, Spinner, useToast } from '../../components/ui';
import { errorMessage } from './format';
import { TaskFiltersBar } from './TaskFiltersBar';
import {
  countActiveFilters,
  filtersToSearchParams,
  parseFilters,
  updateFilters,
  type TaskFilters,
} from './taskFilters';
import { TaskFormModal } from './TaskFormModal';
import { TaskItem } from './TaskItem';
import { TaskList } from './TaskList';
import { useDeleteTask, useTaskList, useUpdateTask } from './useTasks';

const PAGE_SIZE = 20;

type FormState = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; task: TaskDto };

export default function TasksPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseFilters(searchParams);
  const list = useTaskList({ ...filters, pageSize: PAGE_SIZE });
  const updateMutation = useUpdateTask();
  const deleteMutation = useDeleteTask();

  const [form, setForm] = useState<FormState>({ mode: 'closed' });
  const [toDelete, setToDelete] = useState<TaskDto | null>(null);

  const setFilters = useCallback(
    (next: TaskFilters) => setSearchParams(filtersToSearchParams(next)),
    [setSearchParams],
  );
  const onFiltersChange = useCallback(
    (patch: TaskFilters) => setFilters(updateFilters(parseFilters(searchParams), patch)),
    [searchParams, setFilters],
  );
  const resetFilters = () => setFilters({});

  async function changeStatus(task: TaskDto, status: TaskStatus) {
    try {
      await updateMutation.mutateAsync({ id: task.id, input: { status } });
      toast.success(`« ${task.title} » : statut mis à jour`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await deleteMutation.mutateAsync(toDelete.id);
      toast.success('Tâche supprimée');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setToDelete(null);
    }
  }

  const data = list.data;
  const page = filters.page ?? 1;
  const pageCount = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const hasFilters = countActiveFilters(filters) > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[34px] leading-10 font-bold tracking-[-0.035em]">Tâches</h1>
          {data && (
            <p className="mt-1 text-sm text-ink-600" aria-live="polite">
              {data.total} tâche{data.total > 1 ? 's' : ''}
              {hasFilters ? ' correspondant aux filtres' : ''}
            </p>
          )}
        </div>
        <Button className="shrink-0" onClick={() => setForm({ mode: 'create' })}>
          Nouvelle tâche
        </Button>
      </div>

      <TaskFiltersBar filters={filters} onChange={onFiltersChange} onReset={resetFilters} />

      {list.isPending ? (
        <div className="flex justify-center py-12 text-ink-900">
          <Spinner size="lg" label="Chargement des tâches…" />
        </div>
      ) : list.isError ? (
        <div role="alert" className="rounded-2xl bg-late p-6">
          <p className="font-bold text-late-ink">Impossible de charger les tâches.</p>
          <p className="mt-1 text-sm text-late-ink">{errorMessage(list.error)}</p>
          <Button variant="secondary" className="mt-4" onClick={() => list.refetch()}>
            Réessayer
          </Button>
        </div>
      ) : data!.items.length === 0 ? (
        hasFilters ? (
          <EmptyState
            title="Aucune tâche ne correspond à ces filtres"
            description="Modifiez la recherche ou réinitialisez les filtres."
            action={
              <Button variant="secondary" onClick={resetFilters}>
                Réinitialiser les filtres
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="Aucune tâche pour le moment"
            description="Créez votre première tâche pour commencer."
            action={<Button onClick={() => setForm({ mode: 'create' })}>Nouvelle tâche</Button>}
          />
        )
      ) : (
        <>
          <TaskList label="Liste des tâches" busy={list.isFetching}>
            {data!.items.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                updating={updateMutation.isPending && updateMutation.variables?.id === task.id}
                onStatusChange={(status) => changeStatus(task, status)}
                onEdit={() => setForm({ mode: 'edit', task })}
                onDelete={() => setToDelete(task)}
              />
            ))}
          </TaskList>
          {pageCount > 1 && (
            <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => onFiltersChange({ page: page - 1 })}
              >
                Précédent
              </Button>
              <span className="text-sm text-ink-600">
                Page {page} sur {pageCount}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= pageCount}
                onClick={() => onFiltersChange({ page: page + 1 })}
              >
                Suivant
              </Button>
            </nav>
          )}
        </>
      )}

      <TaskFormModal
        open={form.mode !== 'closed'}
        task={form.mode === 'edit' ? form.task : undefined}
        defaultProjectId={filters.projectId}
        onClose={() => setForm({ mode: 'closed' })}
      />
      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer la tâche ?"
        message={
          <>
            La tâche <strong>« {toDelete?.title} »</strong> sera définitivement supprimée.
          </>
        }
        confirmLabel="Supprimer"
        danger
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
