import type { TaskPriority, TaskStatus } from '@taskflow/shared';
import { cx } from './cx';

/** Cercle vide, à moitié plein ou coché : le même pictogramme de statut dans toute l'application. */
export function StatusIcon({ status, className }: { status: TaskStatus; className?: string }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden
      className={cx('shrink-0', className)}
    >
      {status === 'DONE' ? (
        <>
          <circle cx="7" cy="7" r="7" fill="currentColor" />
          <path d="M4 7.2 6.2 9.4 10 5" stroke="#fff" strokeWidth="1.6" />
        </>
      ) : (
        <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.75" />
      )}
      {status === 'IN_PROGRESS' && <path d="M7 3.5a3.5 3.5 0 0 1 0 7z" fill="currentColor" />}
    </svg>
  );
}

const PRIORITY_LEVEL: Record<TaskPriority, number> = { LOW: 1, NORMAL: 2, HIGH: 3 };

/** Trois barres, remplies selon la priorité : lisible sans la couleur. */
export function PriorityIcon({ priority }: { priority: TaskPriority }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
      {[1, 2, 3].map((level) => (
        <rect
          key={level}
          x={(level - 1) * 4.5}
          y={12 - level * 4}
          width="3"
          height={level * 4}
          opacity={level <= PRIORITY_LEVEL[priority] ? 1 : 0.25}
        />
      ))}
    </svg>
  );
}

const ACTION_PATHS = {
  edit: 'M11.3 2.7l2 2L5.5 12.5 2.8 13.2l.7-2.7zM9.8 4.2l2 2',
  delete: 'M2.5 4.5h11M6 4.5V2.8h4v1.7M4 4.5l.6 8.7h6.8l.6-8.7M6.7 7v3.7M9.3 7v3.7',
} as const;

export function ActionIcon({ name }: { name: keyof typeof ACTION_PATHS }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={ACTION_PATHS[name]} />
    </svg>
  );
}
