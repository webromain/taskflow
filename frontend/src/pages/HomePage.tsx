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
        <h1 className="text-[34px] leading-10 font-bold tracking-[-0.035em]">Tableau de bord</h1>
        <p className="mt-1 text-sm text-ink-600">
          Vos tâches, celles qui vous sont assignées et celles de vos projets.
        </p>
      </div>

      {isPending && (
        <div className="flex justify-center py-12 text-ink-900">
          <Spinner size="lg" label="Chargement du tableau de bord…" />
        </div>
      )}

      {/* Si une actualisation échoue, les derniers indicateurs connus restent affichés dessous. */}
      {error && (
        <div role="alert" className="rounded-2xl bg-late p-6">
          <p className="font-bold text-late-ink">
            {data
              ? 'Impossible d’actualiser le tableau de bord : les données affichées peuvent être dépassées.'
              : 'Impossible de charger le tableau de bord.'}
          </p>
          <p className="mt-1 text-sm text-late-ink">{errorMessage(error)}</p>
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
        <div className="space-y-4" aria-busy={isFetching}>
          <StatusCounters counts={data.counts} />
          <div className="grid items-start gap-4 xl:grid-cols-2">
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
