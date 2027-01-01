import { TASK_STATUS_LABELS, TASK_STATUSES, type TaskDto, type TaskStatus } from '@taskflow/shared';
import { Link } from 'react-router';
import {
  Button,
  cx,
  DueBadge,
  Select,
  TaskPriorityBadge,
  TaskStatusBadge,
} from '../../components/ui';
import { formatDueDate } from './format';

const statusOptions = TASK_STATUSES.map((s) => ({ value: s, label: TASK_STATUS_LABELS[s] }));

export interface TaskItemProps {
  task: TaskDto;
  onStatusChange: (status: TaskStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
  /** Changement de statut en cours pour cette tâche. */
  updating?: boolean;
}

/** Une tâche de la liste : carte sur mobile, ligne compacte sur grand écran. */
export function TaskItem({ task, onStatusChange, onEdit, onDelete, updating }: TaskItemProps) {
  const titleId = `task-${task.id}-title`;
  return (
    <li
      aria-labelledby={titleId}
      data-testid="task-item"
      className={cx(
        'rounded-lg border bg-white p-4 shadow-sm',
        task.isOverdue ? 'border-red-200' : 'border-slate-200',
      )}
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1">
          <h3
            id={titleId}
            className={cx(
              'font-medium break-words text-slate-900',
              task.status === 'DONE' && 'text-slate-500 line-through',
            )}
          >
            {task.title}
          </h3>
          {task.description && (
            <p className="mt-1 line-clamp-2 text-sm break-words text-slate-600">
              {task.description}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <TaskStatusBadge status={task.status} />
            <TaskPriorityBadge priority={task.priority} />
            <DueBadge isOverdue={task.isOverdue} isDueSoon={task.isDueSoon} />
            {task.dueDate && <span>Échéance : {formatDueDate(task.dueDate)}</span>}
            {task.project && (
              <Link to={`/projects/${task.project.id}`} className="text-indigo-600 hover:underline">
                {task.project.name}
              </Link>
            )}
            <span>{task.assignee ? `Responsable : ${task.assignee.name}` : 'Non assignée'}</span>
          </div>
        </div>

        {(task.canEdit || task.canDelete) && (
          <div className="flex shrink-0 items-center gap-2">
            {/* Actions masquées sans le droit correspondant (le serveur refuse de toute façon). */}
            {task.canEdit && (
              <>
                <div className="w-36">
                  <Select
                    aria-label={`Statut de « ${task.title} »`}
                    options={statusOptions}
                    value={task.status}
                    disabled={updating}
                    onChange={(e) => onStatusChange(e.target.value as TaskStatus)}
                  />
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onEdit}
                  aria-label={`Modifier « ${task.title} »`}
                >
                  Modifier
                </Button>
              </>
            )}
            {task.canDelete && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onDelete}
                aria-label={`Supprimer « ${task.title} »`}
              >
                Supprimer
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
