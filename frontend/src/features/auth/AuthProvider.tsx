import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { AuthResponse } from '@taskflow/shared';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import * as authApi from '../../api/auth';
import { ApiError } from '../../api/client';
import { queryKeys } from '../../api/queryKeys';
import { useToast } from '../../components/ui';
import { AuthContext, type AuthApi } from './authContext';

type Session = AuthResponse | null;

/** Supprime toutes les données en cache sauf la session : rien ne doit passer d'un compte à l'autre. */
function clearUserData(queryClient: QueryClient) {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== queryKeys.me[0] });
}

/** Remplace la session après une connexion ou une déconnexion. */
async function replaceSession(queryClient: QueryClient, session: Session) {
  // Une vérification de session encore en cours écraserait la nouvelle valeur.
  await queryClient.cancelQueries({ queryKey: queryKeys.me });
  clearUserData(queryClient);
  queryClient.setQueryData<Session>(queryKeys.me, session);
}

/**
 * Fournit useAuth(). La session vit dans le cache React Query sous queryKeys.me :
 * AuthResponse si quelqu'un est connecté, null sinon.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [signedOut, setSignedOut] = useState(false);

  const { data, isError, refetch } = useQuery({
    queryKey: queryKeys.me,
    queryFn: async ({ signal }): Promise<Session> => {
      const next = await authApi.getSession(signal);
      signal.throwIfAborted();
      const previous = queryClient.getQueryData<Session>(queryKeys.me);
      // Session expirée, ou autre compte connecté depuis un autre onglet.
      if (previous && previous.user.id !== next?.user.id) {
        clearUserData(queryClient);
        if (!next) toast.info('Votre session est terminée. Reconnectez-vous pour continuer.');
      }
      return next;
    },
    staleTime: Infinity,
    refetchOnWindowFocus: 'always',
  });

  // Un 401 sur n'importe quel appel peut signaler une session expirée : on le vérifie auprès du
  // serveur au lieu de le supposer (un mot de passe actuel incorrect répond aussi 401).
  useEffect(() => {
    const onError = (error: unknown) => {
      if (!(error instanceof ApiError) || error.status !== 401) return;
      if (!queryClient.getQueryData<Session>(queryKeys.me)) return;
      // refetch() emploie la queryFn ci-dessus, même si une page observe aussi queryKeys.me avec la sienne.
      void refetch({ cancelRefetch: false });
    };
    const stopQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') onError(event.action.error);
    });
    const stopMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') onError(event.action.error);
    });
    return () => {
      stopQueries();
      stopMutations();
    };
  }, [queryClient, refetch]);

  const api = useMemo<AuthApi>(
    () => ({
      user: data?.user ?? null,
      // Une vérification ratée en arrière-plan ne déconnecte pas : la dernière session connue reste.
      status: data !== undefined ? 'ready' : isError ? 'error' : 'loading',
      signedOut,
      retry: () => void refetch(),
      login: async (input) => {
        const next = await authApi.login(input);
        setSignedOut(false);
        await replaceSession(queryClient, next);
      },
      register: async (input) => {
        const next = await authApi.register(input);
        setSignedOut(false);
        await replaceSession(queryClient, next);
      },
      logout: async () => {
        await authApi.logout();
        setSignedOut(true);
        await replaceSession(queryClient, null);
      },
    }),
    [data, isError, refetch, signedOut, queryClient],
  );

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}
