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
  // Mot fréquent, mot rare ou mot absent.
  const { q, total } = auHasard(donnees.recherches);
  const res = appeler('GET', `/tasks?q=${q}`, { compte: donnees.chef });
  verifier(res, 200, {
    ...pageAttendue(total),
    'mot présent dans chaque titre': (b) =>
      b.items.every((t) => t.title.toLowerCase().includes(q.toLowerCase())),
  });
}

export const handleSummary = resumer({
  id: 'PERF-08',
  titre: 'Recherche par mot',
  objectif: 'GET /tasks?q=… sur 10 000 tâches visibles (mot fréquent, rare ou absent)',
  charge: '20 VU sans pause, 30 s',
});
