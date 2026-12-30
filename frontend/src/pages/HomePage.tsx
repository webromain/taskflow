import { DUE_SOON_DAYS } from '@taskflow/shared';
import { Button, Spinner } from '../components/ui';
import { DueTasksSection } from '../features/dashboard/DueTasksSection';
import { StatusCounters } from '../features/dashboard/StatusCounters';
import { dueSoonTasksUrl, overdueTasksUrl } from '../features/dashboard/taskLinks';
import { useDashboard } from '../features/dashboard/useDashboard';
import { errorMessage } from '../features/tasks/format';

/** Page d'accueil : tableau de bord (GET /api/dashboard). Propriétaire : Nicolas. */
export default function HomePage() {
  const { data, error, isPending, isFetching, refetch } = useDashboard();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Tableau de bord</h1>
        <p className="text-sm text-slate-600">
          Vos tâches, celles qui vous sont assignées et celles de vos projets.
        </p>
      </div>

      {isPending && (
        <div className="flex justify-center py-12 text-indigo-600">
          <Spinner size="lg" label="Chargement du tableau de bord…" />
        </div>
      )}

      {/* Si une actualisation échoue, les derniers indicateurs connus restent affichés dessous. */}
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
          <p className="font-medium text-red-800">
            {data
              ? 'Impossible d’actualiser le tableau de bord : les données affichées peuvent être dépassées.'
              : 'Impossible de charger le tableau de bord.'}
          </p>
          <p className="mt-1 text-sm text-red-700">{errorMessage(error)}</p>
          <Button
            variant="secondary"
            className="mt-4"
            loading={isFetching}
            onClick={() => refetch()}
          >
            Réessayer
          </Button>
        </div>
      )}

      {data && (
        <div className="space-y-6" aria-busy={isFetching}>
          <StatusCounters counts={data.counts} />
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <DueTasksSection
              title="En retard"
              tone="danger"
              tasks={data.overdue}
              allTasksUrl={overdueTasksUrl()}
              emptyTitle="Aucune tâche en retard"
              emptyDescription="Bravo, vous êtes à jour !"
            />
            <DueTasksSection
              title="Échéances proches"
              tone="warning"
              tasks={data.dueSoon}
              allTasksUrl={dueSoonTasksUrl()}
              emptyTitle="Rien d’urgent"
              emptyDescription={`Aucune échéance dans les ${DUE_SOON_DAYS} prochains jours.`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
