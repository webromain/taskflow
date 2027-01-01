import type { ReactNode } from 'react';
import { cx } from './cx';

export interface EmptyStateProps {
  title: string;
  description?: string;
  /** Bouton d'action, ex. « Créer une tâche » ou « Réinitialiser les filtres ». */
  action?: ReactNode;
  className?: string;
}

/** Message affiché quand une liste est vide. */
export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cx(
        'flex flex-col items-start px-6',
        'rounded-2xl bg-white py-10 sm:px-8',
        className,
      )}
    >
      <p className="text-lg font-bold tracking-[-0.01em] text-ink-900">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-ink-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
