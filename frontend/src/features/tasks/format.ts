import { ApiError } from '../../api/client';

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "2026-12-31" → "31 déc. 2026". Les échéances sont des dates sans heure (UTC). */
export function formatDueDate(dateOnly: string): string {
  return dateFormatter.format(new Date(`${dateOnly}T00:00:00.000Z`));
}

/** Message d'erreur à afficher à l'utilisateur, quelle que soit l'erreur. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Votre session a expiré ou vous n’êtes pas connecté.';
    if (error.status === 403)
      return error.message || 'Vous n’avez pas le droit de faire cette action.';
    if (error.status === 404) return 'Cette tâche n’existe plus ou ne vous est pas accessible.';
    return error.message;
  }
  return 'Une erreur inattendue est survenue.';
}

/** Erreurs de validation renvoyées par l'API, indexées par champ ({ title: '…' }). */
export function fieldErrorsFrom(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  const out: Record<string, string> = {};
  for (const d of error.details) if (d.field && !out[d.field]) out[d.field] = d.message;
  return out;
}
