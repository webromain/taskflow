import {
  appeler,
  compteDuVu,
  donnees,
  optionsCommunes,
  pause,
  resumer,
  SANS_ERREUR,
  secondes,
  verifier,
} from '../lib/commun.js';

export const options = {
  ...optionsCommunes,
  scenarios: {
    parcours: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: [
        // Arrivées étalées : la connexion de 30 personnes au même instant relève de PERF-05.
        { duration: `${secondes(10)}s`, target: 30 },
        { duration: `${secondes(60, 15)}s`, target: 30 },
      ],
    },
  },
  thresholds: {
    ...SANS_ERREUR,
    'http_req_duration{etape:connexion}': ['p(95)<1000'],
    'http_req_duration{etape:navigation}': ['p(95)<500'],
    'http_req_duration{etape:ecriture}': ['p(95)<500'],
  },
};

const connexion = { etape: 'connexion' };
const navigation = { etape: 'navigation' };
const ecriture = { etape: 'ecriture' };

/** Une session complète, avec le cookie reçu à la connexion (comme dans un navigateur). */
export default function () {
  const { id, email, projets } = compteDuVu(donnees.auteurs);
  const corps = { email, password: donnees.motDePasse };
  const session = appeler('POST', '/auth/login', { corps, tags: connexion });
  if (!verifier(session, 200, { 'bon utilisateur': (b) => b.user.id === id })) return;

  verifier(appeler('GET', '/dashboard', { tags: navigation }), 200, {
    'trois listes présentes': (b) => b.counts.DONE > 0 && b.overdue.length + b.dueSoon.length > 0,
  });
  pause();

  verifier(appeler('GET', '/projects', { tags: navigation }), 200, {
    'mes projets': (b) => b.length === projets.length,
  });
  pause();

  const [projet] = projets;
  const detail = { nom: 'GET /projects/:id', tags: navigation };
  verifier(appeler('GET', `/projects/${projet}`, detail), 200, {
    'bon projet': (b) => b.id === projet,
  });
  verifier(appeler('GET', `/tasks?projectId=${projet}`, { tags: navigation }), 200, {
    'tâches du projet seulement': (b) =>
      b.total === 500 && b.items.every((t) => t.project.id === projet),
  });
  pause();

  const creation = appeler('POST', '/tasks', {
    corps: { title: `Parcours ${email}`, projectId: donnees.bacASable, assigneeId: id },
    tags: ecriture,
  });
  if (verifier(creation, 201, { 'tâche créée à mon nom': (t) => t.creator.id === id })) {
    const tache = `/tasks/${creation.json('id')}`;
    pause();
    const fin = { corps: { status: 'DONE' }, nom: 'PATCH /tasks/:id', tags: ecriture };
    verifier(appeler('PATCH', tache, fin), 200, { 'tâche terminée': (t) => t.status === 'DONE' });
    pause();
    const suppression = { nom: 'DELETE /tasks/:id', tags: ecriture };
    verifier(appeler('DELETE', tache, suppression), 204);
  }

  verifier(appeler('POST', '/auth/logout', { tags: navigation }), 204);
}

export const handleSummary = resumer({
  id: 'PERF-11',
  titre: 'Parcours utilisateur complet',
  objectif: 'Connexion, tableau de bord, projets, création, modification et suppression de tâche',
  charge: '30 VU arrivés en 10 s, pause d’environ 1 s entre les pages, 1 min',
});
