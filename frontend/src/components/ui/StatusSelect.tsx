import { TASK_STATUS_LABELS, TASK_STATUSES, type TaskStatus } from '@taskflow/shared';
import { cx } from './cx';
import { StatusIcon } from './icons';
import { STATUS_FILL } from './statusStyles';

export interface StatusSelectProps {
  value: TaskStatus;
  onChange: (status: TaskStatus) => void;
  disabled?: boolean;
  'aria-label': string;
}

/** Statut modifiable sur place : même pastille que <TaskStatusBadge>, avec un chevron. */
export function StatusSelect({ value, onChange, ...props }: StatusSelectProps) {
  return (
    <div className={cx('relative w-36 rounded-full', STATUS_FILL[value])}>
      <StatusIcon
        status={value}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
      />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as TaskStatus)}
        className="select-chevron h-9 w-full cursor-pointer rounded-full pr-8 pl-8 text-[13px] font-semibold transition-colors hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-wait disabled:opacity-60"
        {...props}
      >
        {TASK_STATUSES.map((status) => (
          <option key={status} value={status} className="bg-white text-ink-900">
            {TASK_STATUS_LABELS[status]}
          </option>
        ))}
      </select>
    </div>
  );
}
