import {
  appeler,
  auHasard,
  donnees,
  optionsCommunes,
  pageAttendue,
  resumer,
  SANS_ERREUR,
  secondes,
  verifier,
} from '../lib/commun.js';

export const options = {
  ...optionsCommunes,
  vus: 20,
  duration: `${secondes(30)}s`,
  thresholds: { ...SANS_ERREUR, http_req_duration: ['p(95)<500'] },
};

export default function () {
  // Le chef voit les 10 000 tâches ; 4 combinaisons de 3 filtres tirées au sort.
  const filtre = auHasard(donnees.filtres);
  const res = appeler('GET', `/tasks?${filtre.requete}`, { compte: donnees.chef });
  verifier(res, 200, pageAttendue(filtre.total));
}

export const handleSummary = resumer({
  id: 'PERF-02',
  titre: 'Filtres combinés',
  objectif: 'GET /tasks avec 3 filtres combinés sur 10 000 tâches visibles',
  charge: '20 VU sans pause, 30 s',
});
