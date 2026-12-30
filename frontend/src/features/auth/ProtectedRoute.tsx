import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './authContext';
import type { LoginState } from './redirect';
import { SessionGate } from './SessionGate';

/** Pages privées : sans session, redirige vers /login en gardant la page demandée. */
export function ProtectedRoute() {
  const { user, signedOut } = useAuth();
  const { pathname, search } = useLocation();
  const state: LoginState | null = signedOut ? null : { from: pathname + search };

  return (
    <SessionGate>
      {user ? (
        // key : si le compte change, les pages repartent de zéro.
        <Outlet key={user.id} />
      ) : (
        <Navigate to="/login" replace state={state} />
      )}
    </SessionGate>
  );
}
