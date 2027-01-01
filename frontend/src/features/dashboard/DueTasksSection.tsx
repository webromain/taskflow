import type { TaskDto } from '@taskflow/shared';
import { useId } from 'react';
import { Link } from 'react-router';
import { Badge, cx, EmptyState, TaskPriorityBadge, TaskStatusBadge } from '../../components/ui';
import { formatDueDate } from '../tasks/format';

/** Au-delà, le tableau de bord n'est plus un résumé : « Tout voir » ouvre la liste complète. */
const MAX_VISIBLE = 5;

export interface DueTasksSectionProps {
  title: string;
  /** Tâches déjà triées par le serveur (échéance croissante). */
  tasks: TaskDto[];
  /** Page Tâches filtrée sur le contenu de la section. */
  allTasksUrl: string;
  /** danger : section « En retard », mise en évidence en rouge. */
  tone: 'danger' | 'warning';
  emptyTitle: string;
  emptyDescription: string;
}

export function DueTasksSection({
  title,
  tasks,
  allTasksUrl,
  tone,
  emptyTitle,
  emptyDescription,
}: DueTasksSectionProps) {
  const titleId = useId();
  const highlighted = tone === 'danger' && tasks.length > 0;
  const visible = tasks.slice(0, MAX_VISIBLE);

  return (
    <section
      aria-labelledby={titleId}
      className={cx(
        'min-w-0 rounded-xl border p-4 sm:p-5',
        highlighted ? 'border-red-300 bg-red-50' : 'border-slate-200 bg-white',
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2
            id={titleId}
            className={cx('text-lg font-semibold', highlighted ? 'text-red-800' : 'text-slate-900')}
          >
            {title}
          </h2>
          {tasks.length > 0 && <Badge tone={tone}>{tasks.length}</Badge>}
        </div>
        {tasks.length > 0 && (
          <Link
            to={allTasksUrl}
            aria-label={`Tout voir : ${title}`}
            className="shrink-0 text-sm font-medium text-indigo-700 hover:underline"
          >
            Tout voir
          </Link>
        )}
      </div>

      {tasks.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <>
          <ul aria-labelledby={titleId} className="space-y-2">
            {visible.map((task) => (
              <DueTask key={task.id} task={task} />
            ))}
          </ul>
          {tasks.length > visible.length && (
            <p className="mt-3 text-sm text-slate-600">
              {visible.length} tâches affichées sur {tasks.length}
            </p>
          )}
        </>
      )}
    </section>
  );
}

function DueTask({ task }: { task: TaskDto }) {
  return (
    <li
      className={cx(
        'rounded-lg border bg-white p-3',
        task.isOverdue ? 'border-red-200' : 'border-slate-200',
      )}
    >
      <h3 className="font-medium break-words text-slate-900">{task.title}</h3>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
        {task.dueDate && (
          <span className={cx(task.isOverdue && 'font-medium text-red-700')}>
            Échéance : {formatDueDate(task.dueDate)}
          </span>
        )}
        <TaskStatusBadge status={task.status} />
        <TaskPriorityBadge priority={task.priority} />
        {task.project ? (
          <Link
            to={`/projects/${task.project.id}`}
            className="min-w-0 break-words text-indigo-600 hover:underline"
          >
            {task.project.name}
          </Link>
        ) : (
          <span>Sans projet</span>
        )}
      </div>
    </li>
  );
}
