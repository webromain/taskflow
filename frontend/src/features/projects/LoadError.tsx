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
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
      <p className="font-medium text-red-800">{title}</p>
      <p className="mt-1 text-sm text-red-700">{projectErrorMessage(error)}</p>
      <Button variant="secondary" className="mt-4" onClick={onRetry}>
        Réessayer
      </Button>
    </div>
  );
}
