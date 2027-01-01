/* global __ITER */
import {
  appeler,
  compteDuVu,
  donnees,
  optionsCommunes,
  resumer,
  SANS_ERREUR,
  secondes,
  verifier,
} from '../lib/commun.js';

export const options = {
  ...optionsCommunes,
  scenarios: {
    creations: {
      executor: 'constant-arrival-rate', // débit imposé, même si l'API ralentit
      rate: 20,
      timeUnit: '1s',
      duration: `${secondes(30)}s`,
      preAllocatedVUs: 20,
      maxVUs: 30,
    },
  },
  thresholds: {
    ...SANS_ERREUR,
    http_req_duration: ['p(95)<500'],
    dropped_iterations: ['count==0'], // le débit de 20 req/s a vraiment été tenu
  },
};

export default function () {
  const auteur = compteDuVu(donnees.auteurs);
  const corps = {
    title: `Création sous charge ${auteur.email} ${__ITER}`,
    priority: 'HIGH',
    dueDate: donnees.jour,
    projectId: donnees.bacASable,
    assigneeId: auteur.id,
  };
  const res = appeler('POST', '/tasks', { compte: auteur, corps });
  verifier(res, 201, {
    'tâche enregistrée telle qu’envoyée': (t) =>
      t.id.length > 0 &&
      t.title === corps.title &&
      t.priority === 'HIGH' &&
      t.status === 'TODO' &&
      t.dueDate === corps.dueDate,
    'créateur, responsable et projet exacts': (t) =>
      t.creator.id === auteur.id &&
      t.assignee.id === auteur.id &&
      t.project.id === donnees.bacASable,
  });
}

export const handleSummary = resumer({
  id: 'PERF-04',
  titre: 'Création de tâches',
  objectif: 'POST /tasks à 20 requêtes par seconde, sans aucune erreur',
  charge: '20 req/s imposées, 30 s',
});
