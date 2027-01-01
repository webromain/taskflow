import {
  PROJECT_ROLE_LABELS,
  TASK_STATUSES,
  type ProjectDto,
  type ProjectRole,
  type TaskStatus,
} from '@taskflow/shared';
import { cx, STATUS_FILL } from '../../components/ui';

const COUNT_LABELS: Record<TaskStatus, string> = {
  TODO: 'À faire',
  IN_PROGRESS: 'En cours',
  DONE: 'Terminées',
};

export function RoleLabel({ role }: { role: ProjectRole }) {
  return <span className="font-semibold">{PROJECT_ROLE_LABELS[role]}</span>;
}

/** Nombre de tâches par statut. */
export function TaskCounts({ counts }: { counts: ProjectDto['taskCounts'] }) {
  return (
    <ul aria-label="Tâches par statut" className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
      {TASK_STATUSES.map((status) => (
        <li key={status} className="flex items-center gap-1.5 whitespace-nowrap">
          <span aria-hidden className={cx('h-2.5 w-2.5 rounded-full', STATUS_FILL[status])} />
          <span>{`${COUNT_LABELS[status]} : ${counts[status]}`}</span>
        </li>
      ))}
    </ul>
  );
}
