import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type TaskPriority,
  type TaskStatus,
} from '@taskflow/shared';
import type { ReactNode } from 'react';
import { BADGE_TONE_CLASSES, PRIORITY_TONES, STATUS_TONES, type BadgeTone } from './badgeTones';
import { cx } from './cx';
import { PriorityIcon, StatusIcon } from './icons';
import { STATUS_FILL } from './statusStyles';

export interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}

/** Étiquette sur fond coloré : à garder pour ce qui demande de l'attention. */
export function Badge({ tone = 'neutral', className, children }: BadgeProps) {
  return (
    <span
      data-tone={tone}
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        BADGE_TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Statut : pastille à la couleur du statut. */
export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span
      data-tone={STATUS_TONES[status]}
      className={cx(
        'inline-flex h-7 items-center gap-1.5 rounded-full pr-3 pl-2 text-[13px] font-semibold whitespace-nowrap',
        STATUS_FILL[status],
      )}
    >
      <StatusIcon status={status} />
      {TASK_STATUS_LABELS[status]}
    </span>
  );
}

export interface TaskPriorityBadgeProps {
  priority: TaskPriority;
  /** Sous un en-tête de colonne « Priorité » : le mot n'est pas répété quand les colonnes sont affichées. */
  inColumn?: boolean;
}

/** Priorité : barres + texte ; seule la priorité élevée est colorée. */
export function TaskPriorityBadge({ priority, inColumn = false }: TaskPriorityBadgeProps) {
  const label = TASK_PRIORITY_LABELS[priority];
  const fullLabel = `Priorité ${label.toLowerCase()}`;
  return (
    <span
      data-tone={PRIORITY_TONES[priority]}
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap',
        priority === 'HIGH' ? 'font-semibold text-red-700' : 'text-ink-600',
      )}
    >
      <PriorityIcon priority={priority} />
      {inColumn ? (
        <>
          <span className="@4xl:sr-only">{fullLabel}</span>
          <span aria-hidden className="hidden @4xl:inline">
            {label}
          </span>
        </>
      ) : (
        fullLabel
      )}
    </span>
  );
}

/** Badges d'échéance : « En retard » prime sur « Échéance proche ». Rien si aucun des deux. */
export function DueBadge({ isOverdue, isDueSoon }: { isOverdue: boolean; isDueSoon: boolean }) {
  if (isOverdue) return <Badge tone="danger">En retard</Badge>;
  if (isDueSoon) return <Badge tone="warning">Échéance proche</Badge>;
  return null;
}
