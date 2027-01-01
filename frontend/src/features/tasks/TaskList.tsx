import type { ReactNode } from 'react';
import { cx } from '../../components/ui';

/**
 * Colonnes communes à l'en-tête et aux lignes : tâche, priorité, échéance, statut, actions.
 * `@4xl` : selon la largeur de la LISTE (et non de l'écran), car le menu latéral en prend une part.
 */
export const TASK_COLUMNS =
  '@4xl:grid @4xl:grid-cols-[minmax(0,1fr)_5.5rem_7.5rem_9rem_4.75rem] @4xl:gap-x-5';

export interface TaskListProps {
  label: string;
  busy?: boolean;
  /** Des <TaskItem>. */
  children: ReactNode;
}

/** Liste de tâches : colonnes alignées quand la place le permet, lignes empilées sinon. */
export function TaskList({ label, busy, children }: TaskListProps) {
  return (
    <div className="@container overflow-hidden rounded-2xl bg-white">
      {/* Repère visuel seulement : chaque ligne porte déjà ses libellés pour les lecteurs d'écran. */}
      <div
        aria-hidden
        className={cx(
          TASK_COLUMNS,
          'hidden border-b border-ink-100 px-5 py-3 text-xs font-semibold text-ink-500',
        )}
      >
        <span>Tâche</span>
        <span>Priorité</span>
        <span>Échéance</span>
        <span>Statut</span>
      </div>
      <ul aria-label={label} aria-busy={busy} className="divide-y divide-ink-100">
        {children}
      </ul>
    </div>
  );
}
