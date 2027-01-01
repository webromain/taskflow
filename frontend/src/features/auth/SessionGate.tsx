import type { ReactNode } from 'react';
import { Button, Spinner } from '../../components/ui';
import { useAuth } from './authContext';

/** Attend de savoir si quelqu'un est connecté avant d'afficher la page (ou de rediriger). */
export function SessionGate({ children }: { children: ReactNode }) {
  const { status, retry } = useAuth();

  if (status === 'loading') {
    return (
      <div className="flex justify-center py-12 text-ink-900">
        <Spinner size="lg" label="Vérification de la session…" />
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div role="alert" className="rounded-2xl bg-late p-6">
        <p className="font-bold text-late-ink">Impossible de vérifier votre session.</p>
        <p className="mt-1 text-sm text-late-ink">Le serveur ne répond pas correctement.</p>
        <Button variant="secondary" className="mt-4" onClick={retry}>
          Réessayer
        </Button>
      </div>
    );
  }
  return children;
}
