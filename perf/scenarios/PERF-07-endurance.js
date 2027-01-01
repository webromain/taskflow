import exec from 'k6/execution';
import {
  appeler,
  compteDuVu,
  donnees,
  lectureCourante,
  optionsCommunes,
  pause,
  resumer,
  SANS_ERREUR,
  sansDegradation,
  secondes,
  verifier,
} from '../lib/commun.js';

const DUREE = secondes(300, 15);

export const options = {
  ...optionsCommunes,
  vus: 30,
  duration: `${DUREE}s`,
  thresholds: {
    ...SANS_ERREUR,
    'http_req_duration{tiers:1}': ['p(95)<300'],
    'http_req_duration{tiers:3}': ['p(95)<300'],
  },
};

/** Tiers du test en cours : 1, 2 ou 3. */
function tiersActuel() {
  const avancement = (Date.now() - exec.scenario.startTime) / 1000 / DUREE;
  return String(Math.min(Math.floor(avancement * 3) + 1, 3));
}

export default function () {
  const tags = { tiers: tiersActuel() };
  if (Math.random() < 0.9) {
    lectureCourante(compteDuVu(donnees.membres), tags);
  } else {
    // 10 % d'écritures : une tâche créée puis supprimée, la base ne grossit pas.
    const compte = compteDuVu(donnees.auteurs);
    const corps = { title: 'Tâche d’endurance', projectId: donnees.bacASable };
    const creation = appeler('POST', '/tasks', { compte, corps, tags });
    if (verifier(creation, 201, { 'titre exact': (t) => t.title === corps.title })) {
      const chemin = `/tasks/${creation.json('id')}`;
      verifier(appeler('DELETE', chemin, { compte, tags, nom: 'DELETE /tasks/:id' }), 204);
    }
  }
  pause();
}

export const handleSummary = resumer(
  {
    id: 'PERF-07',
    titre: 'Endurance',
    objectif:
      'Aucune dégradation des temps de réponse dans la durée (90 % lectures, 10 % écritures)',
    charge: '30 VU, pause d’environ 1 s, 5 min',
  },
  {
    seuilsCalcules: (data) => [
      sansDegradation(
        data,
        'dernier tiers contre premier tiers',
        'http_req_duration{tiers:1}',
        'http_req_duration{tiers:3}',
      ),
    ],
  },
);
