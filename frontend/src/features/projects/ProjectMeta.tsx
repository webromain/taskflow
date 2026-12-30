import {
  PROJECT_ROLE_LABELS,
  TASK_STATUSES,
  type ProjectDto,
  type ProjectRole,
  type TaskStatus,
} from '@taskflow/shared';
import { Badge, STATUS_TONES } from '../../components/ui';

const COUNT_LABELS: Record<TaskStatus, string> = {
  TODO: 'À faire',
  IN_PROGRESS: 'En cours',
  DONE: 'Terminées',
};

export function RoleBadge({ role }: { role: ProjectRole }) {
  return <Badge tone={role === 'ADMIN' ? 'info' : 'neutral'}>{PROJECT_ROLE_LABELS[role]}</Badge>;
}

/** Nombre de tâches par statut. */
export function TaskCountBadges({ counts }: { counts: ProjectDto['taskCounts'] }) {
  return (
    <ul aria-label="Tâches par statut" className="flex flex-wrap gap-2">
      {TASK_STATUSES.map((status) => (
        <li key={status}>
          <Badge tone={STATUS_TONES[status]}>
            {COUNT_LABELS[status]} : {counts[status]}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
