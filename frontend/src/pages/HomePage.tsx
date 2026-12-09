import { useQuery } from '@tanstack/react-query';
import { TASK_STATUS_LABELS, TASK_STATUSES } from '@taskflow/shared';
import { getHealth } from '../api/health';
import { queryKeys } from '../api/queryKeys';

// Propriétaire : Nicolas (sprint 3) : deviendra le tableau de bord (GET /api/dashboard).
function ApiStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: queryKeys.health,
    queryFn: getHealth,
    refetchInterval: 15_000,
  });

  let tone = 'border-slate-200 bg-white text-slate-600';
  let dot = 'bg-slate-400';
  let text = 'Vérification de l’API…';

  if (isError) {
    tone = 'border-red-200 bg-red-50 text-red-800';
    dot = 'bg-red-500';
    text = 'API injoignable. Vérifiez que le backend est démarré.';
  } else if (data?.status === 'ok') {
    tone = 'border-emerald-200 bg-emerald-50 text-emerald-800';
    dot = 'bg-emerald-500';
    text = 'API opérationnelle · base de données connectée';
  } else if (data?.status === 'degraded') {
    tone = 'border-amber-200 bg-amber-50 text-amber-800';
    dot = 'bg-amber-500';
    text = 'API joignable, mais la base de données est indisponible';
  }

  return (
    <div role="status" aria-busy={isPending} className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-sm ${tone}`}>
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} aria-hidden />
      {text}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Bienvenue sur TaskFlow</h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          Créez, organisez, attribuez et suivez vos tâches, seul ou en équipe.
        </p>
      </section>

      <ApiStatus />

      <section aria-labelledby="indicators-title">
        <h2 id="indicators-title" className="mb-3 text-lg font-semibold">
          Indicateurs
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {TASK_STATUSES.map((status) => (
            <div key={status} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">{TASK_STATUS_LABELS[status]}</p>
              <p className="mt-1 text-3xl font-semibold text-slate-300">–</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">Les compteurs seront branchés à l’étape 5 (tableau de bord).</p>
      </section>
    </div>
  );
}
