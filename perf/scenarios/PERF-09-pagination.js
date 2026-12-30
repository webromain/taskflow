import {
  appeler,
  donnees,
  optionsCommunes,
  pageAttendue,
  resumer,
  SANS_ERREUR,
  sansDegradation,
  secondes,
  verifier,
} from '../lib/commun.js';

export const options = {
  ...optionsCommunes,
  vus: 10,
  duration: `${secondes(30)}s`,
  thresholds: {
    ...SANS_ERREUR,
    'http_req_duration{page:1}': ['p(95)<500'],
    'http_req_duration{page:100}': ['p(95)<500'],
  },
};

export default function () {
  const { chef } = donnees;
  const [debut, loin] = [1, 100].map((page) => {
    const res = appeler('GET', `/tasks?page=${page}`, { compte: chef, tags: { page: `${page}` } });
    verifier(res, 200, pageAttendue(chef.attendu.total, page));
    return res;
  });
  verifier(loin, 200, {
    'aucune tâche commune aux deux pages': (b) => {
      const dejaVues = debut.json('items').map((t) => t.id);
      return b.items.every((t) => !dejaVues.includes(t.id));
    },
  });
}

export const handleSummary = resumer(
  {
    id: 'PERF-09',
    titre: 'Pagination profonde',
    objectif: 'La page 100 de GET /tasks n’est pas nettement plus lente que la page 1',
    charge: '10 VU sans pause, 30 s',
  },
  {
    seuilsCalcules: (data) => [
      sansDegradation(
        data,
        'page 100 contre page 1',
        'http_req_duration{page:1}',
        'http_req_duration{page:100}',
      ),
    ],
  },
);
