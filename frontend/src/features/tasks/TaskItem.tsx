import type { TaskDto, TaskStatus } from '@taskflow/shared';
import { Link } from 'react-router';
import {
  ActionIcon,
  Button,
  cx,
  DueBadge,
  ProjectMark,
  StatusSelect,
  TaskPriorityBadge,
  TaskStatusBadge,
} from '../../components/ui';
import { formatDueDate } from './format';
import { TASK_COLUMNS } from './TaskList';

export interface TaskItemProps {
  task: TaskDto;
  onStatusChange: (status: TaskStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
  /** Changement de statut en cours pour cette tâche. */
  updating?: boolean;
  /** Dans la page d'un projet, rappeler son nom à chaque ligne n'apporte rien. */
  hideProject?: boolean;
}

/** Une ligne de <TaskList>. */
export function TaskItem({
  task,
  onStatusChange,
  onEdit,
  onDelete,
  updating,
  hideProject = false,
}: TaskItemProps) {
  const titleId = `task-${task.id}-title`;
  const done = task.status === 'DONE';
  const project = hideProject ? null : task.project;

  return (
    <li
      aria-labelledby={titleId}
      data-testid="task-item"
      className={cx(
        TASK_COLUMNS,
        'flex flex-wrap items-center gap-x-3 gap-y-2.5 px-4 py-4 text-[13px] text-ink-600 sm:px-5',
      )}
    >
      <div className="flex w-full min-w-0 gap-3">
        {!hideProject && <ProjectMark name={task.project?.name} className="mt-0.5" />}
        <div className="min-w-0 flex-1">
          <h3
            id={titleId}
            className={cx(
              'text-[15px] leading-snug font-semibold break-words',
              done ? 'text-ink-500 line-through decoration-ink-400' : 'text-ink-900',
            )}
          >
            {task.title}
          </h3>
          {task.description && (
            <p className="mt-0.5 line-clamp-2 break-words">{task.description}</p>
          )}
          <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
            {project && (
              <Link
                to={`/projects/${project.id}`}
                className="min-w-0 font-medium break-words text-ink-800 underline decoration-ink-300 underline-offset-2 hover:decoration-ink-900"
              >
                {project.name}
              </Link>
            )}
            <span className="min-w-0 break-words">
              {task.assignee ? `Responsable : ${task.assignee.name}` : 'Non assignée'}
            </span>
          </p>
        </div>
      </div>

      <TaskPriorityBadge inColumn priority={task.priority} />

      {/* Cellule gardée même vide : les colonnes restent alignées. */}
      <div
        className={cx(
          'flex items-center gap-x-2 gap-y-1 @4xl:flex-col @4xl:items-start',
          !task.dueDate && '@max-4xl:hidden',
        )}
      >
        {task.dueDate && (
          <>
            <span className="sr-only">{`Échéance : ${formatDueDate(task.dueDate)}`}</span>
            <span
              aria-hidden
              className={cx('whitespace-nowrap', task.isOverdue && 'font-semibold text-red-700')}
            >
              {formatDueDate(task.dueDate)}
            </span>
          </>
        )}
        <DueBadge isOverdue={task.isOverdue} isDueSoon={task.isDueSoon} />
      </div>

      {/* Liste étroite : le statut et les actions passent toujours à la ligne. */}
      <div aria-hidden className="h-0 w-full @2xl:hidden" />

      {/* Actions masquées sans le droit correspondant (le serveur refuse de toute façon). */}
      <div className="flex items-center">
        {task.canEdit ? (
          <StatusSelect
            aria-label={`Statut de « ${task.title} »`}
            value={task.status}
            disabled={updating}
            onChange={onStatusChange}
          />
        ) : (
          <TaskStatusBadge status={task.status} />
        )}
      </div>

      <div className="flex gap-1 @max-4xl:ml-auto">
        {task.canEdit && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onEdit}
            title="Modifier"
            aria-label={`Modifier « ${task.title} »`}
          >
            <ActionIcon name="edit" />
          </Button>
        )}
        {task.canDelete && (
          <Button
            variant="ghost"
            size="icon"
            className="hover:bg-late hover:text-late-ink"
            onClick={onDelete}
            title="Supprimer"
            aria-label={`Supprimer « ${task.title} »`}
          >
            <ActionIcon name="delete" />
          </Button>
        )}
      </div>
    </li>
  );
}
