/** État de navigation transmis à /login par ProtectedRoute. */
export interface LoginState {
  from: string;
}

/**
 * Page à ouvrir après la connexion. Seuls les chemins internes sont acceptés : une valeur comme
 * « //site-pirate.fr » enverrait l'utilisateur ailleurs (redirection ouverte).
 */
export function redirectTarget(state: unknown): string {
  const from = (state as Partial<LoginState> | null)?.from;
  if (typeof from !== 'string' || !from.startsWith('/')) return '/';
  try {
    const url = new URL(from, window.location.origin);
    if (url.origin !== window.location.origin || url.pathname.startsWith('//')) return '/';
    return url.pathname + url.search;
  } catch {
    return '/';
  }
}
