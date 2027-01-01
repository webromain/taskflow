import { Button } from '../../components/ui';
import { projectErrorMessage } from './format';

export interface LoadErrorProps {
  title: string;
  error: unknown;
  onRetry: () => void;
}

/** Échec de chargement, avec un bouton pour réessayer. */
export function LoadError({ title, error, onRetry }: LoadErrorProps) {
  return (
    <div role="alert" className="rounded-2xl bg-late p-6">
      <p className="font-bold text-late-ink">{title}</p>
      <p className="mt-1 text-sm text-late-ink">{projectErrorMessage(error)}</p>
      <Button variant="secondary" className="mt-4" onClick={onRetry}>
        Réessayer
      </Button>
    </div>
  );
}
