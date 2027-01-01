import type { TaskDto } from '@taskflow/shared';
import { useId } from 'react';
import { Link } from 'react-router';
import { cx, projectColor, TaskPriorityBadge, TaskStatusBadge } from '../../components/ui';
import { formatDueDate } from '../tasks/format';

/** Au-delà, le tableau de bord n'est plus un résumé : « Tout voir » ouvre la liste complète. */
const MAX_VISIBLE = 5;

export interface DueTasksSectionProps {
  title: string;
  /** Tâches déjà triées par le serveur (échéance croissante). */
  tasks: TaskDto[];
  /** Page Tâches filtrée sur le contenu de la section. */
  allTasksUrl: string;
  /** danger : section « En retard », sur fond rouge clair dès qu'elle contient une tâche. */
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
  const visible = tasks.slice(0, MAX_VISIBLE);

  const filled = tone === 'danger' && tasks.length > 0;

  return (
    <section
      aria-labelledby={titleId}
      className={cx('min-w-0 rounded-2xl p-2', filled ? 'bg-late' : 'bg-white')}
    >
      <div
        className={cx(
          'flex items-baseline justify-between gap-3 px-3 pt-3 pb-3.5',
          filled && 'text-late-ink',
        )}
      >
        <h2 id={titleId} className="text-xl font-bold tracking-[-0.02em]">
          {title}
        </h2>
        {tasks.length > 0 && (
          <Link
            to={allTasksUrl}
            aria-label={`Tout voir : ${title}`}
            className="shrink-0 text-sm font-semibold underline decoration-current/40 underline-offset-4 hover:decoration-current"
          >
            Tout voir ({tasks.length})
          </Link>
        )}
      </div>

      {tasks.length === 0 ? (
        <div className="px-3 pb-5">
          <p className="font-semibold">{emptyTitle}</p>
          <p className="mt-1 text-sm text-ink-600">{emptyDescription}</p>
        </div>
      ) : (
        <>
          <ul aria-labelledby={titleId} className="space-y-1">
            {visible.map((task) => (
              <DueTask key={task.id} task={task} />
            ))}
          </ul>
          {tasks.length > visible.length && (
            <p className={cx('px-3 py-3 text-[13px]', filled ? 'text-late-ink' : 'text-ink-600')}>
              {visible.length} tâches affichées sur {tasks.length}
            </p>
          )}
        </>
      )}
    </section>
  );
}

/** La date d'abord : c'est elle qui ordonne la liste. */
function DueTask({ task }: { task: TaskDto }) {
  const [day, month, year] = task.dueDate ? formatDueDate(task.dueDate).split(' ') : [];
  // L'année n'est écrite que si elle n'est pas évidente.
  const otherYear = year !== String(new Date().getUTCFullYear());
  return (
    <li className="flex gap-3.5 rounded-xl bg-white p-2.5">
      {task.dueDate && (
        <p
          className={cx(
            'flex w-14 shrink-0 flex-col items-center justify-center self-start rounded-lg py-1.5',
            task.isOverdue ? 'bg-red-600 text-white' : 'bg-soon text-soon-ink',
          )}
        >
          <span className="sr-only">{`Échéance : ${formatDueDate(task.dueDate)}`}</span>
          <span aria-hidden className="text-xl leading-6 font-bold">
            {day}
          </span>
          <span aria-hidden className="text-[11px] leading-4 font-medium whitespace-nowrap">
            {otherYear ? `${month} ${year!.slice(2)}` : month}
          </span>
        </p>
      )}
      <div className="min-w-0 flex-1 self-center">
        <h3 className="text-[15px] leading-snug font-semibold break-words text-ink-900">
          {task.title}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-ink-600">
          <TaskStatusBadge status={task.status} />
          <TaskPriorityBadge priority={task.priority} />
          {task.project ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                aria-hidden
                className={cx(
                  'h-2.5 w-2.5 shrink-0 rounded-[3px]',
                  projectColor(task.project.name),
                )}
              />
              <Link
                to={`/projects/${task.project.id}`}
                className="min-w-0 font-medium break-words text-ink-800 underline decoration-ink-300 underline-offset-2 hover:decoration-ink-900"
              >
                {task.project.name}
              </Link>
            </span>
          ) : (
            <span>Sans projet</span>
          )}
        </div>
      </div>
    </li>
  );
}
