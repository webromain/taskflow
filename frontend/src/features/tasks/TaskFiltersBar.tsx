import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  type TaskPriority,
  type TaskSort,
  type TaskStatus,
} from '@taskflow/shared';
import { useEffect, useState } from 'react';
import { Button, cx, FormField, Input, Select } from '../../components/ui';
import { countActiveFilters, type TaskFilters } from './taskFilters';
import { useMyProjects, useProjectMembers } from './useAssignment';

const statusOptions = TASK_STATUSES.map((s) => ({ value: s, label: TASK_STATUS_LABELS[s] }));
const priorityOptions = TASK_PRIORITIES.map((p) => ({ value: p, label: TASK_PRIORITY_LABELS[p] }));
const baseAssigneeOptions = [
  { value: 'me', label: 'Moi' },
  { value: 'none', label: 'Personne' },
];
const sortOptions: { value: TaskSort; label: string }[] = [
  { value: '-updatedAt', label: 'Dernière modification' },
  { value: 'dueDate', label: 'Échéance (la plus proche)' },
  { value: '-dueDate', label: 'Échéance (la plus lointaine)' },
  { value: '-priority', label: 'Priorité (haute d’abord)' },
  { value: 'priority', label: 'Priorité (basse d’abord)' },
  { value: '-createdAt', label: 'Création (récentes)' },
  { value: 'createdAt', label: 'Création (anciennes)' },
];

/* Deux lignes pleines sur grand écran (10 colonnes) : 4 + 3 + 3, puis 5 × 2. */
const wideCell = 'min-w-0 md:col-span-2 xl:col-span-3';
const filterCell = 'min-w-0 md:col-span-2';

/** Délai avant d'appliquer la recherche : on n'appelle pas l'API à chaque touche. */
export const SEARCH_DEBOUNCE_MS = 300;

export interface TaskFiltersBarProps {
  filters: TaskFilters;
  onChange: (patch: TaskFilters) => void;
  onReset: () => void;
}

export function TaskFiltersBar({ filters, onChange, onReset }: TaskFiltersBarProps) {
  const [search, setSearch] = useState(filters.q ?? '');

  // L'URL change (retour arrière, réinitialisation) : le champ suit.
  const [lastQ, setLastQ] = useState(filters.q);
  if (filters.q !== lastQ) {
    setLastQ(filters.q);
    setSearch(filters.q ?? '');
  }

  useEffect(() => {
    const value = search.trim();
    if (value === (filters.q ?? '')) return;
    const timer = setTimeout(() => onChange({ q: value || undefined }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search, filters.q, onChange]);

  const active = countActiveFilters(filters);
  const projects = useMyProjects();
  const members = useProjectMembers(filters.projectId);
  const projectOptions = (projects.data ?? []).map((p) => ({ value: p.id, label: p.name }));
  // Un projet choisi : on peut filtrer sur chacun de ses membres.
  const assigneeOptions = [
    ...baseAssigneeOptions,
    ...(members.data ?? []).map((m) => ({ value: m.userId, label: m.name })),
  ];
  // Lien partagé avec un id de projet inconnu de la liste : on l'affiche quand même.
  if (filters.projectId && !projectOptions.some((o) => o.value === filters.projectId)) {
    projectOptions.push({ value: filters.projectId, label: 'Projet sélectionné' });
  }
  if (filters.assigneeId && !assigneeOptions.some((o) => o.value === filters.assigneeId)) {
    assigneeOptions.push({ value: filters.assigneeId, label: 'Responsable sélectionné' });
  }
  // Sur mobile, les filtres avancés sont repliés pour laisser la place à la liste.
  const [expanded, setExpanded] = useState(false);

  return (
    <section
      aria-label="Filtres des tâches"
      className="md:grid md:grid-cols-6 md:gap-3 xl:grid-cols-10"
    >
      <div className="flex items-end gap-3 md:col-span-4">
        <FormField label="Rechercher" className="flex-1">
          {(field) => (
            <Input
              {...field}
              type="search"
              placeholder="Titre de la tâche…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          )}
        </FormField>
        <Button
          variant="secondary"
          className="md:hidden"
          aria-expanded={expanded}
          aria-controls="task-filters-advanced"
          onClick={() => setExpanded((v) => !v)}
        >
          Filtres{active > 0 ? ` (${active})` : ''}
        </Button>
      </div>
      <div
        id="task-filters-advanced"
        className={cx(
          expanded ? 'grid' : 'hidden',
          // Sur grand écran, les champs rejoignent la grille de la barre.
          'mt-3 grid-cols-2 gap-3 md:contents',
        )}
      >
        <FormField label="Projet" className={wideCell}>
          {(field) => (
            <Select
              {...field}
              options={projectOptions}
              placeholder="Tous les projets"
              value={filters.projectId ?? ''}
              onChange={(e) => {
                const projectId = e.target.value || undefined;
                // Un responsable propre à l'ancien projet n'a plus de sens.
                const keepAssignee = filters.assigneeId === 'me' || filters.assigneeId === 'none';
                onChange({
                  projectId,
                  ...(keepAssignee ? {} : { assigneeId: undefined }),
                });
              }}
            />
          )}
        </FormField>
        <FormField label="Responsable" className={wideCell}>
          {(field) => (
            <Select
              {...field}
              options={assigneeOptions}
              placeholder="Tout le monde"
              value={filters.assigneeId ?? ''}
              onChange={(e) => onChange({ assigneeId: e.target.value || undefined })}
            />
          )}
        </FormField>
        <FormField label="Statut" className={filterCell}>
          {(field) => (
            <Select
              {...field}
              options={statusOptions}
              placeholder="Tous les statuts"
              value={filters.status ?? ''}
              onChange={(e) => onChange({ status: (e.target.value || undefined) as TaskStatus })}
            />
          )}
        </FormField>
        <FormField label="Priorité" className={filterCell}>
          {(field) => (
            <Select
              {...field}
              options={priorityOptions}
              placeholder="Toutes les priorités"
              value={filters.priority ?? ''}
              onChange={(e) =>
                onChange({ priority: (e.target.value || undefined) as TaskPriority })
              }
            />
          )}
        </FormField>
        <FormField label="Échéance à partir du" className={filterCell}>
          {(field) => (
            <Input
              {...field}
              type="date"
              value={filters.dueFrom ?? ''}
              max={filters.dueTo}
              onChange={(e) => onChange({ dueFrom: e.target.value || undefined })}
            />
          )}
        </FormField>
        <FormField label="Échéance jusqu’au" className={filterCell}>
          {(field) => (
            <Input
              {...field}
              type="date"
              value={filters.dueTo ?? ''}
              min={filters.dueFrom}
              onChange={(e) => onChange({ dueTo: e.target.value || undefined })}
            />
          )}
        </FormField>
        <FormField label="Trier par" className={cx(filterCell, 'max-md:col-span-2')}>
          {(field) => (
            <Select
              {...field}
              options={sortOptions}
              value={filters.sort ?? '-updatedAt'}
              onChange={(e) => onChange({ sort: e.target.value as TaskSort })}
            />
          )}
        </FormField>
      </div>

      <div className="mt-3 flex min-h-9 flex-wrap items-center justify-between gap-x-3 md:col-span-full md:mt-0">
        <label className="inline-flex items-center gap-2 text-sm text-ink-700">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={filters.overdue === true}
            onChange={(e) => onChange({ overdue: e.target.checked ? true : undefined })}
          />
          Seulement les tâches en retard
        </label>
        <Button
          variant="ghost"
          size="sm"
          className="-mr-3 disabled:invisible max-md:disabled:hidden"
          onClick={onReset}
          disabled={active === 0 && !filters.sort}
        >
          Réinitialiser les filtres{active > 0 ? ` (${active})` : ''}
        </Button>
      </div>
    </section>
  );
}
