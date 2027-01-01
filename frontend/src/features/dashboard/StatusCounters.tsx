import {
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  type DashboardDto,
  type TaskStatus,
} from '@taskflow/shared';
import { Link } from 'react-router';
import { cx, STATUS_FILL, StatusIcon } from '../../components/ui';
import { statusTasksUrl } from './taskLinks';

/** Libellés des compteurs : au pluriel, contrairement au statut d'une tâche. */
const COUNTER_LABELS: Record<TaskStatus, string> = { ...TASK_STATUS_LABELS, DONE: 'Terminées' };

/** Un aplat par statut, qui ouvre la liste filtrée. */
export function StatusCounters({ counts }: { counts: DashboardDto['counts'] }) {
  return (
    <section aria-labelledby="counters-title">
      <h2 id="counters-title" className="sr-only">
        Tâches par statut
      </h2>
      <ul className="grid grid-cols-3 gap-2 sm:gap-4">
        {TASK_STATUSES.map((status) => (
          <li key={status}>
            <Link
              to={statusTasksUrl(status)}
              className={cx(
                'group flex h-full flex-col justify-between gap-4 rounded-2xl p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:gap-8 sm:p-5',
                STATUS_FILL[status],
              )}
            >
              <span className="flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap sm:text-base">
                <StatusIcon status={status} className="max-[359px]:hidden" />
                <span className="underline-offset-4 group-hover:underline">
                  {COUNTER_LABELS[status]}
                </span>
              </span>{' '}
              <span className="text-5xl leading-none font-bold tracking-[-0.05em] sm:text-7xl">
                {counts[status]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
