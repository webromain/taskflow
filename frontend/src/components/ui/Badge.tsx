import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type TaskPriority,
  type TaskStatus,
} from '@taskflow/shared';
import type { ReactNode } from 'react';
import { BADGE_TONE_CLASSES, PRIORITY_TONES, STATUS_TONES, type BadgeTone } from './badgeTones';
import { cx } from './cx';

export interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}

export function Badge({ tone = 'neutral', className, children }: BadgeProps) {
  return (
    <span
      data-tone={tone}
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
        BADGE_TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{TASK_STATUS_LABELS[status]}</Badge>;
}

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  return (
    <Badge tone={PRIORITY_TONES[priority]}>
      Priorité {TASK_PRIORITY_LABELS[priority].toLowerCase()}
    </Badge>
  );
}

/** Badges d'échéance : « En retard » prime sur « Échéance proche ». Rien si aucun des deux. */
export function DueBadge({ isOverdue, isDueSoon }: { isOverdue: boolean; isDueSoon: boolean }) {
  if (isOverdue) return <Badge tone="danger">En retard</Badge>;
  if (isDueSoon) return <Badge tone="warning">Échéance proche</Badge>;
  return null;
}
