import { TASK_STATUSES, type TaskStatus } from '@taskflow/shared';
import { cx } from './cx';
import { STATUS_FILL } from './statusStyles';

/** Répartition des tâches par statut. Décorative : les nombres sont toujours écrits à côté. */
export function StatusBar({ counts }: { counts: Record<TaskStatus, number> }) {
  const total = TASK_STATUSES.reduce((sum, status) => sum + counts[status], 0);
  return (
    <div aria-hidden className={cx('flex h-3 gap-1', total === 0 && 'rounded-full bg-ink-100')}>
      {TASK_STATUSES.map(
        (status) =>
          counts[status] > 0 && (
            <span
              key={status}
              className={cx('min-w-3 rounded-full', STATUS_FILL[status])}
              style={{ flexGrow: counts[status], flexBasis: 0 }}
            />
          ),
      )}
    </div>
  );
}
