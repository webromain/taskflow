import { QueryClientProvider } from '@tanstack/react-query';
import type { AuthResponse, PublicUser } from '@taskflow/shared';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { createQueryClient } from '../../../src/api/queryClient';
import App from '../../../src/App';
import { ToastProvider } from '../../../src/components/ui';
import { jsonResponse } from '../../utils';
import { LocationProbe } from './LocationProbe';

export const alice: PublicUser = {
  id: 'u1',
  name: 'Alice Martin',
  email: 'alice@test.fr',
  createdAt: '2026-12-01T10:00:00.000Z',
};
export const bob: PublicUser = { ...alice, id: 'u2', name: 'Bob Durand', email: 'bob@test.fr' };

export const session = (user: PublicUser): AuthResponse => ({ user });

export const apiError = (
  status: number,
  code: string,
  message: string,
  details?: { field: string; message: string }[],
) => jsonResponse({ error: { code, message, ...(details ? { details } : {}) } }, status);

export const unauthorized = () => apiError(401, 'UNAUTHORIZED', 'Session invalide ou expirée');

type Handler = (body: unknown) => Response | Promise<Response>;

/**
 * Simule l'API : une fonction par « MÉTHODE /chemin ». Les routes non prévues ne répondent jamais
 * (page en chargement). `routes` peut être modifié pendant le test.
 */
export function mockApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const { pathname } = new URL(input, 'http://localhost');
    const handler = routes[`${init.method ?? 'GET'} ${pathname}`];
    if (!handler) return new Promise<Response>(() => {});
    return handler(typeof init.body === 'string' ? JSON.parse(init.body) : undefined);
  });
  vi.stubGlobal('fetch', fetchMock);

  /** Corps envoyés à une route. */
  const sent = (route: string) =>
    fetchMock.mock.calls
      .filter(
        ([input, init]) =>
          `${init?.method ?? 'GET'} ${new URL(input, 'http://localhost').pathname}` === route,
      )
      .map(([, init]) => (typeof init?.body === 'string' ? JSON.parse(init.body) : undefined));
  return { routes, sent };
}

/** Rend l'application complète, avec le même client React Query que main.tsx (sans nouvel essai). */
export function renderApp(route = '/') {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false, refetchOnWindowFocus: false } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <ToastProvider>
          <App />
          <LocationProbe />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { queryClient };
}
