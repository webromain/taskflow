import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './authContext';
import { redirectTarget } from './redirect';
import { SessionGate } from './SessionGate';

/**
 * Connexion et inscription : inutiles quand on est connecté. C'est aussi ce qui ramène à la page
 * demandée juste après la connexion.
 */
export function GuestRoute() {
  const { user } = useAuth();
  const location = useLocation();

  return (
    <SessionGate>
      {user ? <Navigate to={redirectTarget(location.state)} replace /> : <Outlet />}
    </SessionGate>
  );
}
