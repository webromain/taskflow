import { apiErrorSchema, type ApiErrorBody } from '@taskflow/shared';

type ErrorDetails = NonNullable<ApiErrorBody['error']['details']>;

/** Erreur renvoyée par l'API, au format standard { error: { code, message, details } }. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details: ErrorDetails = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Appel HTTP vers l'API. Les cookies (session) sont toujours envoyés.
 * Lève une ApiError lisible si la réponse n'est pas 2xx.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...init.headers },
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Impossible de contacter le serveur. Vérifiez votre connexion.');
  }

  if (res.status === 204) return undefined as T;

  const body: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(body);
    if (parsed.success) {
      const { code, message, details } = parsed.data.error;
      throw new ApiError(res.status, code, message, details);
    }
    throw new ApiError(res.status, 'UNKNOWN_ERROR', `Erreur inattendue (HTTP ${res.status})`);
  }

  return body as T;
}
