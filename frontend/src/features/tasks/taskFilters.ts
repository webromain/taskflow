import { taskQuerySchema, type TaskQuery } from '@taskflow/shared';

/**
 * Filtres de la page Tâches, gardés dans l'URL (/tasks?status=TODO&q=rapport) :
 * on peut partager le lien, recharger la page ou revenir en arrière sans perdre les filtres.
 */
export type TaskFilters = Partial<Omit<TaskQuery, 'pageSize'>>;

const FILTER_KEYS = [
  'status',
  'priority',
  'projectId',
  'assigneeId',
  'dueFrom',
  'dueTo',
  'overdue',
  'q',
  'sort',
  'page',
] as const;

const shape = taskQuerySchema.shape;

/**
 * Lit les filtres de l'URL. Un paramètre invalide (ex. ?status=FINI, modifié à la main)
 * est ignoré au lieu de faire échouer la page.
 */
export function parseFilters(params: URLSearchParams): TaskFilters {
  const filters: Record<string, unknown> = {};
  for (const key of FILTER_KEYS) {
    const raw = params.get(key);
    if (raw === null || raw.trim() === '') continue;
    const parsed = shape[key].safeParse(raw);
    if (parsed.success && parsed.data !== undefined) filters[key] = parsed.data;
  }
  // Valeurs par défaut : inutile de les garder.
  if (filters.sort === '-updatedAt') delete filters.sort;
  if (filters.page === 1) delete filters.page;
  // Bornes incohérentes : on garde seulement le début (le serveur refuserait la requête).
  if (filters.dueFrom && filters.dueTo && (filters.dueFrom as string) > (filters.dueTo as string)) {
    delete filters.dueTo;
  }
  return filters as TaskFilters;
}

/** Filtres → paramètres d'URL, dans un ordre stable, sans les valeurs vides ou par défaut. */
export function filtersToSearchParams(filters: TaskFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (value === undefined || value === null || value === '') continue;
    if (key === 'sort' && value === '-updatedAt') continue;
    if (key === 'page' && value === 1) continue;
    params.set(key, String(value));
  }
  return params;
}

/**
 * Applique un changement de filtre. Tout changement autre que la page
 * revient à la page 1 (sinon on peut tomber sur une page vide).
 */
export function updateFilters(current: TaskFilters, patch: TaskFilters): TaskFilters {
  const next: TaskFilters = { ...current, ...patch };
  if (!('page' in patch)) delete next.page;
  return next;
}

/** Nombre de filtres actifs (hors tri et pagination), pour le bouton « Réinitialiser ». */
export function countActiveFilters(filters: TaskFilters): number {
  return FILTER_KEYS.filter((key) => key !== 'sort' && key !== 'page' && filters[key] !== undefined)
    .length;
}
