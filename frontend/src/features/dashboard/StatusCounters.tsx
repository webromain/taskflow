import {
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  type DashboardDto,
  type TaskStatus,
} from '@taskflow/shared';
import { Link } from 'react-router';
import { statusTasksUrl } from './taskLinks';

/** Libellés des compteurs : au pluriel, contrairement au statut d'une tâche. */
const COUNTER_LABELS: Record<TaskStatus, string> = { ...TASK_STATUS_LABELS, DONE: 'Terminées' };

/** Une carte par statut, qui ouvre la liste des tâches filtrée sur ce statut. */
export function StatusCounters({ counts }: { counts: DashboardDto['counts'] }) {
  return (
    <section aria-labelledby="counters-title">
      <h2 id="counters-title" className="sr-only">
        Tâches par statut
      </h2>
      <ul className="grid grid-cols-3 gap-3 sm:gap-4">
        {TASK_STATUSES.map((status) => (
          <li key={status}>
            <Link
              to={statusTasksUrl(status)}
              className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-colors hover:border-indigo-300 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:p-5"
            >
              <span className="text-sm text-slate-600">{COUNTER_LABELS[status]}</span>{' '}
              <span className="mt-1 text-3xl font-semibold text-slate-900">{counts[status]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
