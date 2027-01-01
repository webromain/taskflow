/* global __ENV, __VU */
/**
 * Outils communs aux scénarios k6. Les scénarios se lancent avec perf/lancer.ts, qui prépare
 * la base, démarre l'API et fournit les variables d'environnement PERF_*.
 */
import { check, sleep } from 'k6';
import http from 'k6/http';

if (!__ENV.PERF_DONNEES) {
  throw new Error('PERF_DONNEES absent : lancer les scénarios avec « npm run test:perf »');
}

/** Jeu de données et résultats attendus (type Donnees dans perf/donnees.ts). */
export const donnees = JSON.parse(__ENV.PERF_DONNEES);

const RAPIDE = __ENV.PERF_RAPIDE === '1';

/** Durée en secondes, réduite en mode rapide. */
export const secondes = (normale, rapide = 5) => (RAPIDE ? rapide : normale);

/** Seuils exigés partout : aucune requête en erreur, toutes les réponses justes. */
export const SANS_ERREUR = { http_req_failed: ['rate==0'], checks: ['rate==1'] };

/** Un compte de la liste par utilisateur virtuel (VU). */
export const compteDuVu = (comptes) => comptes[(__VU - 1) % comptes.length];

export const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];

/** Temps de lecture entre deux actions : environ 1 s (de 0,5 à 1,5 s). */
export const pause = () => sleep(0.5 + Math.random());

/**
 * Appelle l'API. `nom` regroupe les mesures d'une même route (les URL contiennent des identifiants).
 * Sans `compte`, c'est le cookie reçu à la connexion qui est utilisé, comme dans un navigateur.
 */
export function appeler(methode, chemin, { nom, compte, corps, tags } = {}) {
  return http.request(
    methode,
    `${__ENV.PERF_API}${chemin}`,
    corps === undefined ? null : JSON.stringify(corps),
    {
      headers: corps === undefined ? {} : { 'Content-Type': 'application/json' },
      timeout: '10s', // au-delà, la requête compte comme une erreur
      cookies: compte ? { taskflow_session: compte.jeton } : {},
      tags: { name: nom ?? `${methode} ${chemin.split('?')[0]}`, ...tags },
    },
  );
}

/**
 * Vérifie le statut puis le contenu. `controles` reçoit le JSON de la réponse ; un corps
 * inattendu compte comme un échec au lieu d'interrompre le scénario.
 */
export function verifier(res, statut, controles = {}) {
  const lus = { [`statut ${statut}`]: (r) => r.status === statut };
  let json;
  for (const [nom, controle] of Object.entries(controles)) {
    lus[nom] = (r) => {
      try {
        json ??= r.json();
        return controle(json) === true;
      } catch {
        return false;
      }
    };
  }
  return check(res, lus);
}

/** Contrôles d'une page de GET /tasks dont on connaît le total. */
export const pageAttendue = (total, page = 1, pageSize = 20) => ({
  'total exact': (b) => b.total === total,
  'page demandée': (b) => b.page === page && b.pageSize === pageSize,
  'nombre de tâches exact': (b) =>
    b.items.length === Math.max(0, Math.min(pageSize, total - (page - 1) * pageSize)),
});

/** Contrôles de GET /dashboard pour un compte en lecture seule. */
export function tableauDeBordAttendu({ attendu }) {
  const memeJour = () => new Date().toISOString().slice(0, 10) === donnees.jour;
  const croissant = (taches) =>
    taches.every((t, i) => i === 0 || taches[i - 1].dueDate <= t.dueDate);
  return {
    'compteurs exacts': (b) =>
      ['TODO', 'IN_PROGRESS', 'DONE'].every((s) => b.counts[s] === attendu.compteurs[s]),
    // Les attendus sont calculés pour un jour donné : non comparables si minuit UTC est passé.
    'nombre de retards et d’échéances proches exact': (b) =>
      !memeJour() ||
      (b.overdue.length === attendu.enRetard && b.dueSoon.length === attendu.aEcheanceProche),
    'retards triés et bien en retard': (b) =>
      croissant(b.overdue) && b.overdue.every((t) => t.isOverdue && t.status !== 'DONE'),
  };
}

/** Navigation courante d'un utilisateur ordinaire : une lecture tirée au sort (PERF-06 et PERF-07). */
export function lectureCourante(compte, tags) {
  const tirage = Math.random();
  if (tirage < 0.5) {
    const res = appeler('GET', '/tasks', { compte, tags });
    verifier(res, 200, pageAttendue(compte.attendu.total));
  } else if (tirage < 0.7) {
    const res = appeler('GET', '/dashboard', { compte, tags });
    verifier(res, 200, tableauDeBordAttendu(compte));
  } else if (tirage < 0.85) {
    const res = appeler('GET', '/projects', { compte, tags });
    verifier(res, 200, { 'mes projets': (b) => b.length === compte.projets.length });
  } else {
    const res = appeler('GET', '/tasks?status=DONE&sort=dueDate', { compte, tags });
    verifier(res, 200, pageAttendue(compte.attendu.compteurs.DONE));
  }
}

/** Valeur d'une statistique dans les données de fin de test, ex. ('http_req_duration{page:1}', 'p(95)'). */
export const lire = (data, metrique, statistique) => data.metrics[metrique]?.values[statistique];

/**
 * Compare le p95 de deux groupes de requêtes (k6 ne sait pas le faire avec un seuil).
 * Toléré : +50 %, ou +50 ms quand les temps sont très courts (bruit de mesure).
 */
export function sansDegradation(data, libelle, reference, compare) {
  const avant = lire(data, reference, 'p(95)');
  const apres = lire(data, compare, 'p(95)');
  return {
    libelle: `${libelle} : écart de p95 ≤ +50 % (ou +50 ms)`,
    observe: `${avant?.toFixed(0)} → ${apres?.toFixed(0)} ms`,
    ok: apres <= Math.max(avant * 1.5, avant + 50),
  };
}

/** Options k6 communes. */
export const optionsCommunes = {
  summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max'],
};

/**
 * Fabrique handleSummary : résumé JSON écrit sur la sortie standard et lu par perf/lancer.ts.
 * - fiche : { id, titre, objectif, charge }
 * - seuilsCalcules(data) : seuils supplémentaires [{ libelle, observe, ok }]
 * - remarque(data) : information à afficher (ex. point de rupture)
 */
export function resumer(fiche, { seuilsCalcules = () => [], remarque = () => null } = {}) {
  return (data) => {
    const seuils = Object.entries(data.metrics).flatMap(([metrique, { values, thresholds = {} }]) =>
      Object.entries(thresholds).map(([expression, { ok }]) => ({
        metrique,
        expression,
        observe: values[expression.split(/[<>=!]/)[0].trim()],
        ok,
      })),
    );
    const duree = data.metrics.http_req_duration?.values ?? {};
    const resume = {
      ...fiche,
      seuils,
      seuilsCalcules: seuilsCalcules(data),
      remarque: remarque(data),
      mesures: {
        requetes: lire(data, 'http_reqs', 'count') ?? 0,
        debit: lire(data, 'http_reqs', 'rate') ?? 0,
        tauxErreur: lire(data, 'http_req_failed', 'rate') ?? 1,
        verificationsOk: lire(data, 'checks', 'passes') ?? 0,
        verificationsKo: lire(data, 'checks', 'fails') ?? 0,
        dureeMs: duree,
        octetsRecus: lire(data, 'data_received', 'count') ?? 0,
        dureeTestMs: data.state.testRunDurationMs,
      },
    };
    return { stdout: `\n@@RESUME@@${JSON.stringify(resume)}\n` };
  };
}
