import type { TaskPriority, TaskStatus } from '@taskflow/shared';

export const BADGE_TONE_CLASSES = {
  neutral: 'bg-ink-100 text-ink-700',
  info: 'bg-doing text-doing-ink',
  success: 'bg-done text-done-ink',
  warning: 'bg-soon text-soon-ink',
  danger: 'bg-late text-late-ink',
} as const;

export type BadgeTone = keyof typeof BADGE_TONE_CLASSES;

export const STATUS_TONES: Record<TaskStatus, BadgeTone> = {
  TODO: 'neutral',
  IN_PROGRESS: 'info',
  DONE: 'success',
};

export const PRIORITY_TONES: Record<TaskPriority, BadgeTone> = {
  LOW: 'neutral',
  NORMAL: 'info',
  HIGH: 'danger',
};
