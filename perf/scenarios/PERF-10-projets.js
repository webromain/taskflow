import {
  appeler,
  auHasard,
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
  vus: 30,
  duration: `${secondes(30)}s`,
  thresholds: {
    ...SANS_ERREUR,
    'http_req_duration{route:liste}': ['p(95)<300'],
    'http_req_duration{route:detail}': ['p(95)<300'],
  },
};

const memesCompteurs = (a, b) => ['TODO', 'IN_PROGRESS', 'DONE'].every((s) => a[s] === b[s]);

/** Le projet renvoyé correspond-il au jeu de données ? */
function projetExact(projet) {
  const attendu = donnees.projets.find((p) => p.id === projet.id);
  return (
    attendu !== undefined &&
    projet.name === attendu.nom &&
    projet.memberCount === attendu.membres &&
    memesCompteurs(projet.taskCounts, attendu.compteurs)
  );
}

export default function () {
  const compte = compteDuVu(donnees.membres);
  verifier(appeler('GET', '/projects', { compte, tags: { route: 'liste' } }), 200, {
    'tous mes projets': (b) => b.length === compte.projets.length,
    'compteurs de chaque projet exacts': (b) => b.every(projetExact),
  });

  const id = auHasard(compte.projets);
  const detail = appeler('GET', `/projects/${id}`, {
    compte,
    nom: 'GET /projects/:id',
    tags: { route: 'detail' },
  });
  verifier(detail, 200, {
    'bon projet, compteurs exacts': (b) => b.id === id && projetExact(b),
    'membres listés, moi compris': (b) =>
      b.members.length === b.memberCount && b.members.some((m) => m.userId === compte.id),
  });
}

export const handleSummary = resumer({
  id: 'PERF-10',
  titre: 'Projets',
  objectif: 'GET /projects et GET /projects/:id (compteurs de tâches et membres)',
  charge: '30 VU sans pause, 30 s',
});
