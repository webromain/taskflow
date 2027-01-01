import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

/** Une erreur 4xx (non connecté, introuvable…) donnerait le même résultat : inutile de réessayer. */
function shouldRetry(failureCount: number, error: Error) {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 1;
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // networkMode : hors ligne, React Query mettrait les appels en pause (chargement sans fin)
      // au lieu d'afficher une erreur. L'API peut aussi être locale, donc joignable sans Internet.
      queries: { retry: shouldRetry, refetchOnWindowFocus: false, networkMode: 'always' },
      mutations: { networkMode: 'always' },
    },
  });
}
