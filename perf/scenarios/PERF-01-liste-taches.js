import {
  appeler,
  compteDuVu,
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
  vus: 50,
  duration: `${secondes(30)}s`,
  thresholds: { ...SANS_ERREUR, http_req_duration: ['p(95)<300'] },
};

export default function () {
  const compte = compteDuVu(donnees.membres);
  const res = appeler('GET', '/tasks', { compte });
  verifier(res, 200, {
    ...pageAttendue(compte.attendu.total),
    'plus récemment modifiées d’abord': (b) =>
      b.items.every((t, i) => i === 0 || b.items[i - 1].updatedAt >= t.updatedAt),
  });
}

export const handleSummary = resumer({
  id: 'PERF-01',
  titre: 'Liste des tâches',
  objectif: 'GET /tasks reste rapide avec 50 utilisateurs simultanés',
  charge: '50 VU sans pause, 30 s',
});
