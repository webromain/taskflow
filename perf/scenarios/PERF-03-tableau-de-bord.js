import {
  appeler,
  compteDuVu,
  donnees,
  optionsCommunes,
  resumer,
  SANS_ERREUR,
  secondes,
  tableauDeBordAttendu,
  verifier,
} from '../lib/commun.js';

export const options = {
  ...optionsCommunes,
  vus: 30,
  duration: `${secondes(30)}s`,
  thresholds: { ...SANS_ERREUR, http_req_duration: ['p(95)<300'] },
};

export default function () {
  const compte = compteDuVu(donnees.membres);
  const res = appeler('GET', '/dashboard', { compte });
  verifier(res, 200, tableauDeBordAttendu(compte));
}

export const handleSummary = resumer({
  id: 'PERF-03',
  titre: 'Tableau de bord sous charge',
  objectif:
    'GET /dashboard pour des utilisateurs ordinaires (3 projets, environ 1 500 tâches visibles)',
  charge: '30 VU sans pause, 30 s',
});
