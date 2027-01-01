import exec from 'k6/execution';
import {
  compteDuVu,
  donnees,
  lectureCourante,
  lire,
  optionsCommunes,
  pause,
  resumer,
  secondes,
} from '../lib/commun.js';

const PALIERS = [25, 50, 100, 150, 200];
const MONTEE = secondes(10, 2);
const PLATEAU = secondes(20, 4);
const P95_MAX = 500;

export const options = {
  ...optionsCommunes,
  scenarios: {
    montee: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: PALIERS.flatMap((vus) => [
        { duration: `${MONTEE}s`, target: vus },
        { duration: `${PLATEAU}s`, target: vus },
      ]),
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    // Un seuil par palier : k6 ne détaille que les groupes de requêtes qui en ont un.
    ...Object.fromEntries(
      PALIERS.flatMap((vus) => [
        [`http_req_duration{palier:${vus}}`, [`p(95)<${P95_MAX}`]],
        [`http_reqs{palier:${vus}}`, ['count>0']],
      ]),
    ),
  },
};

/** Palier en cours, ou « montee » pendant une augmentation du nombre d'utilisateurs. */
function palierActuel() {
  const ecoule = (Date.now() - exec.scenario.startTime) / 1000;
  const etape = Math.min(Math.floor(ecoule / (MONTEE + PLATEAU)), PALIERS.length - 1);
  return ecoule % (MONTEE + PLATEAU) < MONTEE ? 'montee' : String(PALIERS[etape]);
}

export default function () {
  lectureCourante(compteDuVu(donnees.membres), { palier: palierActuel() });
  pause();
}

export const handleSummary = resumer(
  {
    id: 'PERF-06',
    titre: 'Montée en charge',
    objectif: 'De 0 à 200 utilisateurs qui naviguent : trouver le point de rupture',
    charge: '0 → 200 VU par paliers (25, 50, 100, 150, 200), pause d’environ 1 s, 2 min 30',
  },
  {
    remarque: (data) => {
      const mesures = PALIERS.map((vus) => ({
        vus,
        p95: lire(data, `http_req_duration{palier:${vus}}`, 'p(95)'),
        debit: lire(data, `http_reqs{palier:${vus}}`, 'count') / PLATEAU,
      }));
      const rupture = mesures.find(({ p95 }) => p95 >= P95_MAX);
      const detail = mesures
        .map(
          ({ vus, p95, debit }) => `${vus} VU : ${p95.toFixed(0)} ms à ${debit.toFixed(0)} req/s`,
        )
        .join(' ; ');
      const conclusion = rupture
        ? `point de rupture (p95 ≥ ${P95_MAX} ms) : ${rupture.vus} VU`
        : `point de rupture non atteint à ${PALIERS.at(-1)} VU`;
      return `${conclusion} (p95 par palier : ${detail})`;
    },
  },
);
