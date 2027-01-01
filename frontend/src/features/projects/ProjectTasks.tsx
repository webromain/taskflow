import { createTaskSchema, type TaskDto, type TaskStatus } from '@taskflow/shared';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  Spinner,
  useToast,
} from '../../components/ui';
import { errorMessage, fieldErrorsFrom } from '../tasks/format';
import { TaskFormModal } from '../tasks/TaskFormModal';
import { TaskItem } from '../tasks/TaskItem';
import { TaskList } from '../tasks/TaskList';
import { useCreateTask, useDeleteTask, useTaskList, useUpdateTask } from '../tasks/useTasks';
import { fieldErrorsFromZod, plural } from './format';
import { LoadError } from './LoadError';
import { useInvalidateProjects } from './useProjects';

const PAGE_SIZE = 20;

/** Ajout rapide : le titre suffit, le reste se complète avec « Modifier ». */
function QuickAddTask({ projectId, onAdded }: { projectId: string; onAdded: () => void }) {
  const toast = useToast();
  const create = useCreateTask();
  const invalidateProjects = useInvalidateProjects();
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const input = { title, projectId };
    const check = createTaskSchema.safeParse(input);
    if (!check.success) {
      setError(fieldErrorsFromZod(check.error).title ?? 'Tâche invalide');
      return;
    }
    try {
      await create.mutateAsync(input);
      toast.success('Tâche créée');
      setTitle('');
      onAdded();
    } catch (err) {
      setError(fieldErrorsFrom(err).title ?? errorMessage(err));
    } finally {
      void invalidateProjects();
    }
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label="Ajouter une tâche au projet"
      className="flex flex-col gap-2 sm:flex-row sm:items-start"
    >
      <FormField label="Nouvelle tâche dans ce projet" error={error} className="flex-1">
        {(field) => (
          <Input
            {...field}
            name="title"
            autoComplete="off"
            placeholder="Titre de la tâche…"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError('');
            }}
          />
        )}
      </FormField>
      <Button type="submit" loading={create.isPending} className="sm:mt-[26px]">
        Ajouter
      </Button>
    </form>
  );
}

/** Onglet « Tâches » : les tâches du projet, avec les mêmes actions que la page Tâches. */
export function ProjectTasks({ projectId }: { projectId: string }) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const list = useTaskList({ projectId, page, pageSize: PAGE_SIZE });
  const update = useUpdateTask();
  const remove = useDeleteTask();
  // Les compteurs du projet dépendent de ses tâches.
  const invalidateProjects = useInvalidateProjects();
  const [toEdit, setToEdit] = useState<TaskDto | null>(null);
  const [toDelete, setToDelete] = useState<TaskDto | null>(null);

  const data = list.data;
  const pageCount = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  // La dernière page vient d'être vidée (suppression) : on revient à la page précédente.
  if (data && !list.isPlaceholderData && page > pageCount) setPage(pageCount);

  async function changeStatus(task: TaskDto, status: TaskStatus) {
    try {
      await update.mutateAsync({ id: task.id, input: { status } });
      toast.success(`« ${task.title} » : statut mis à jour`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      void invalidateProjects();
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      toast.success('Tâche supprimée');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setToDelete(null);
      void invalidateProjects();
    }
  }

  function closeEdit() {
    setToEdit(null);
    void invalidateProjects();
  }

  return (
    <div className="space-y-4">
      <QuickAddTask projectId={projectId} onAdded={() => setPage(1)} />

      {!data ? (
        list.isError ? (
          <LoadError
            title="Impossible de charger les tâches du projet."
            error={list.error}
            onRetry={() => list.refetch()}
          />
        ) : (
          <div className="flex justify-center py-12 text-ink-900">
            <Spinner size="lg" label="Chargement des tâches…" />
          </div>
        )
      ) : data.total === 0 ? (
        <EmptyState
          title="Aucune tâche dans ce projet"
          description="Ajoutez la première tâche avec le champ ci-dessus."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="text-ink-600" aria-live="polite">
              {plural(data.total, 'tâche')}
            </p>
            <Link
              to={`/tasks?projectId=${encodeURIComponent(projectId)}`}
              className="font-medium underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900"
            >
              Filtrer dans la page Tâches
            </Link>
          </div>
          <TaskList label="Tâches du projet" busy={list.isFetching}>
            {data.items.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                hideProject
                updating={update.isPending && update.variables?.id === task.id}
                onStatusChange={(status) => changeStatus(task, status)}
                onEdit={() => setToEdit(task)}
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
                onClick={() => setPage(page - 1)}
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
                onClick={() => setPage(page + 1)}
              >
                Suivant
              </Button>
            </nav>
          )}
        </>
      )}

      <TaskFormModal open={toEdit !== null} task={toEdit ?? undefined} onClose={closeEdit} />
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
        loading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
