import {
  appeler,
  donnees,
  lire,
  optionsCommunes,
  resumer,
  SANS_ERREUR,
  secondes,
  tableauDeBordAttendu,
  verifier,
} from '../lib/commun.js';

export const options = {
  ...optionsCommunes,
  vus: 10,
  duration: `${secondes(30)}s`,
  thresholds: { ...SANS_ERREUR, http_req_duration: ['p(95)<300'] },
};

export default function () {
  const res = appeler('GET', '/dashboard', { compte: donnees.chef });
  verifier(res, 200, tableauDeBordAttendu(donnees.chef));
}

export const handleSummary = resumer(
  {
    id: 'PERF-12',
    titre: 'Tableau de bord, cas le plus lourd',
    objectif: 'GET /dashboard pour un utilisateur qui voit 10 000 tâches (20 projets)',
    charge: '10 VU sans pause, 30 s',
  },
  {
    remarque: (data) => {
      const { enRetard, aEcheanceProche } = donnees.chef.attendu;
      const ko = lire(data, 'data_received', 'count') / lire(data, 'http_reqs', 'count') / 1024;
      return `${enRetard} tâches en retard et ${aEcheanceProche} à échéance proche dans chaque réponse, soit ${ko.toFixed(0)} Ko`;
    },
  },
);
