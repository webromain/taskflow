import type { LoginInput, PublicUser, RegisterInput } from '@taskflow/shared';
import { createContext, useContext } from 'react';

export interface AuthApi {
  /** Utilisateur connecté, ou null. Fiable seulement quand `status` vaut 'ready'. */
  user: PublicUser | null;
  /** loading : session en cours de vérification · error : serveur injoignable · ready : on sait. */
  status: 'loading' | 'error' | 'ready';
  /** Vrai après une déconnexion volontaire : la prochaine connexion repart de l'accueil. */
  signedOut: boolean;
  /** Relance la vérification de la session après une erreur. */
  retry: () => void;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthApi | null>(null);

/** Session en cours et actions de compte : const { user, logout } = useAuth(). */
export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans un <AuthProvider>');
  return ctx;
}
