/**
 * Génère le cahier de tests (docs/cahier-de-tests.md) et la synthèse des exécutions
 * (docs/fiches-de-tests/resultats.md), et extrait les captures des tests E2E.
 *
 *   npm run docs:tests
 *
 * Sources :
 * - les fichiers de test eux-mêmes : identifiant, cas testé et emplacement de chaque test ;
 * - les rapports JSON de la dernière exécution, dans rapports-tests/ (voir
 *   docs/fiches-de-tests/README.md pour les produire) : statut réel de chaque test ;
 * - perf/RESULTATS.md pour les tests de performance (généré par npm run test:perf).
 *
 * Un test absent des rapports apparaît « non exécuté » : le cahier ne peut pas afficher
 * un résultat qui n'a pas été obtenu.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const RAPPORTS = path.join(ROOT, 'rapports-tests');
const CAHIER = path.join(ROOT, 'docs/cahier-de-tests.md');
const FICHES = path.join(ROOT, 'docs/fiches-de-tests');
const CAPTURES = path.join(FICHES, 'captures');

// ---------------------------------------------------------------------------
// 1. Inventaire des tests dans le code
// ---------------------------------------------------------------------------

type Categorie = 'Unitaires' | 'Intégration' | 'Sécurité' | 'End-to-end';

interface CasDeTest {
  id: string;
  intitule: string;
  categorie: Categorie;
  /** shared, backend ou frontend pour les tests unitaires */
  paquet: string;
  suite: string;
  fichier: string;
  ligne: number;
  parametre: boolean;
}

const ID = /^([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+[a-z]?)\s*:\s*([\s\S]*)$/;

function categorieDe(fichier: string): { categorie: Categorie; paquet: string } | null {
  if (fichier.startsWith('e2e/')) return { categorie: 'End-to-end', paquet: 'e2e' };
  if (fichier.startsWith('backend/tests/integration/'))
    return { categorie: 'Intégration', paquet: 'backend' };
  if (fichier.startsWith('backend/tests/security/'))
    return { categorie: 'Sécurité', paquet: 'backend' };
  if (fichier.startsWith('backend/tests/unit/'))
    return { categorie: 'Unitaires', paquet: 'backend' };
  if (fichier.startsWith('frontend/tests/')) return { categorie: 'Unitaires', paquet: 'frontend' };
  if (fichier.startsWith('shared/tests/')) return { categorie: 'Unitaires', paquet: 'shared' };
  return null;
}

/** Lit la chaîne littérale qui commence à `i` (', " ou `). Renvoie son contenu et la fin. */
function lireChaine(src: string, i: number): { valeur: string; fin: number } | null {
  const quote = src[i];
  if (quote !== "'" && quote !== '"' && quote !== '`') return null;
  let valeur = '';
  for (let j = i + 1; j < src.length; j++) {
    const c = src[j]!;
    if (c === '\\') {
      valeur += src[j + 1];
      j++;
    } else if (c === quote) {
      return { valeur, fin: j + 1 };
    } else {
      valeur += c;
    }
  }
  return null;
}

/** Position après la parenthèse fermante correspondant à celle en `i` (les chaînes sont sautées). */
function apresParentheses(src: string, i: number): number {
  let profondeur = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j]!;
    if (c === "'" || c === '"' || c === '`') {
      j = (lireChaine(src, j)?.fin ?? j + 1) - 1;
    } else if (c === '(' || c === '[' || c === '{') {
      profondeur++;
    } else if (c === ')' || c === ']' || c === '}') {
      profondeur--;
      if (profondeur === 0) return j + 1;
    }
  }
  return src.length;
}

const sauterEspaces = (src: string, i: number) => {
  while (/\s/.test(src[i] ?? '')) i++;
  return i;
};

function inventorier(fichier: string): CasDeTest[] {
  const cat = categorieDe(fichier);
  if (!cat) return [];
  const src = fs.readFileSync(path.join(ROOT, fichier), 'utf8');
  const ligneDe = (pos: number) => src.slice(0, pos).split('\n').length;

  // Titres des blocs describe, pour situer chaque test.
  const suites: { pos: number; titre: string }[] = [];
  for (const m of src.matchAll(/\b(?:test\.)?describe\s*\(\s*/g)) {
    const chaine = lireChaine(src, m.index + m[0].length);
    if (chaine) suites.push({ pos: m.index, titre: chaine.valeur });
  }

  const cas: CasDeTest[] = [];
  for (const m of src.matchAll(/\b(it|test)(\.each|\.skip|\.only)?\s*\(/g)) {
    let i = m.index + m[0].length - 1; // sur la parenthèse ouvrante
    const parametre = m[2] === '.each';
    if (parametre) {
      i = sauterEspaces(src, apresParentheses(src, i));
      if (src[i] !== '(') continue;
    }
    const chaine = lireChaine(src, sauterEspaces(src, i + 1));
    if (!chaine) continue; // ex. test.skip(!isMobile, …) dans le corps d'un test
    const titre = chaine.valeur.replace(/\s+/g, ' ').trim();
    const id = ID.exec(titre);
    const suite = suites.filter((s) => s.pos < m.index).at(-1)?.titre ?? '';
    cas.push({
      id: id?.[1] ?? '(sans identifiant)',
      intitule: id?.[2] ?? titre,
      ...cat,
      suite,
      fichier,
      ligne: ligneDe(m.index),
      parametre,
    });
  }
  return cas;
}

const fichiersDeTest = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard'],
  {
    cwd: ROOT,
    encoding: 'utf8',
  },
)
  .split('\n')
  .filter((f) => /\.(test|spec)\.tsx?$/.test(f));

const inventaire = fichiersDeTest.flatMap(inventorier);

// ---------------------------------------------------------------------------
// 2. Résultats de la dernière exécution
// ---------------------------------------------------------------------------

type Issue = 'réussi' | 'échoué' | 'ignoré';
interface Resultat {
  issues: Issue[];
  /** E2E : issue par projet Playwright */
  parProjet: Map<string, Issue>;
  erreur?: string;
}

/** Clé : catégorie + identifiant (SEC-29 existe en unitaire dans shared ET en sécurité). */
const resultats = new Map<string, Resultat>();
const cle = (categorie: Categorie, id: string) => `${categorie}|${id}`;
const noter = (
  categorie: Categorie,
  titre: string,
  issue: Issue,
  projet?: string,
  erreur?: string,
) => {
  const id = ID.exec(titre.trim())?.[1];
  if (!id) return;
  const r = resultats.get(cle(categorie, id)) ?? { issues: [], parProjet: new Map() };
  r.issues.push(issue);
  if (projet) r.parProjet.set(projet, issue);
  if (erreur && !r.erreur) r.erreur = erreur;
  resultats.set(cle(categorie, id), r);
};

const lireJson = <T>(nom: string): T | null => {
  const p = path.join(RAPPORTS, nom);
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as T) : null;
};

interface VitestJson {
  startTime: number;
  testResults: {
    assertionResults: { title: string; status: string; failureMessages: string[] }[];
  }[];
}
const RAPPORTS_VITEST: [string, Categorie][] = [
  ['shared.json', 'Unitaires'],
  ['backend-unit.json', 'Unitaires'],
  ['frontend.json', 'Unitaires'],
  ['backend-integration.json', 'Intégration'],
  ['backend-security.json', 'Sécurité'],
];
const dates: number[] = [];
for (const [nom, categorie] of RAPPORTS_VITEST) {
  const rapport = lireJson<VitestJson>(nom);
  if (!rapport) continue;
  dates.push(rapport.startTime);
  for (const fichier of rapport.testResults) {
    for (const a of fichier.assertionResults) {
      const issue: Issue =
        a.status === 'passed' ? 'réussi' : a.status === 'failed' ? 'échoué' : 'ignoré';
      noter(categorie, a.title, issue, undefined, a.failureMessages[0]?.split('\n')[0]);
    }
  }
}

interface PwSuite {
  specs?: {
    title: string;
    tests: {
      projectName: string;
      status: string;
      results: {
        error?: { message?: string };
        attachments?: { name: string; contentType: string; body?: string }[];
      }[];
    }[];
  }[];
  suites?: PwSuite[];
}
const e2e = lireJson<{ suites: PwSuite[]; stats: { startTime: string } }>('e2e.json');
const captures: { id: string; projet: string; nom: string; fichier: string }[] = [];
if (e2e) {
  dates.push(Date.parse(e2e.stats.startTime));
  // Seules les captures E2E sont régénérées : captures/manuel/ (vérification manuelle) est conservé.
  fs.mkdirSync(CAPTURES, { recursive: true });
  for (const f of fs.readdirSync(CAPTURES)) {
    if (/^E2E-.*\.png$/.test(f)) fs.rmSync(path.join(CAPTURES, f));
  }
  const parcourir = (suite: PwSuite) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests) {
        const issue: Issue =
          t.status === 'expected' || t.status === 'flaky'
            ? 'réussi'
            : t.status === 'skipped'
              ? 'ignoré'
              : 'échoué';
        const dernier = t.results.at(-1);
        noter(
          'End-to-end',
          spec.title,
          issue,
          t.projectName,
          dernier?.error?.message?.split('\n')[0],
        );
        const id = ID.exec(spec.title)?.[1];
        for (const a of dernier?.attachments ?? []) {
          if (!id || a.contentType !== 'image/png' || !a.body) continue;
          const fichier = `${id}-${a.name}-${t.projectName}.png`;
          fs.writeFileSync(path.join(CAPTURES, fichier), Buffer.from(a.body, 'base64'));
          captures.push({ id, projet: t.projectName, nom: a.name, fichier });
        }
      }
    }
    for (const s of suite.suites ?? []) parcourir(s);
  };
  e2e.suites.forEach(parcourir);
}

// ---------------------------------------------------------------------------
// 3. Performance : reprise de perf/RESULTATS.md
// ---------------------------------------------------------------------------

const perf = fs
  .readFileSync(path.join(ROOT, 'perf/RESULTATS.md'), 'utf8')
  .split('\n')
  .filter((l) => l.startsWith('| PERF-'))
  .filter((l, i, all) => all.findIndex((x) => x.slice(0, 10) === l.slice(0, 10)) === i)
  .map((l) => l.split('|').map((c) => c.trim()))
  .filter((c) => c.length >= 8)
  .map((c) => ({
    id: c[1]!,
    objectif: c[2]!,
    charge: c[3]!,
    seuils: c[4]!,
    obtenu: c[5]!,
    statut: c[6]!,
  }));
const perfDate = /\*\*Date\*\* : (.+)/.exec(
  fs.readFileSync(path.join(ROOT, 'perf/RESULTATS.md'), 'utf8'),
)?.[1];

// ---------------------------------------------------------------------------
// 4. Écriture
// ---------------------------------------------------------------------------

const echapper = (texte: string) =>
  texte.replace(/\|/g, '\\|').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, ' ');

function statutDe(cas: CasDeTest): string {
  const r = resultats.get(cle(cas.categorie, cas.id));
  if (!r) return '❔ Non exécuté';
  if (r.issues.includes('échoué')) return '❌ Échoué';
  if (cas.categorie === 'End-to-end') {
    const projets = [...r.parProjet].map(([p, i]) =>
      i === 'réussi' ? `${p} ✅` : i === 'ignoré' ? `${p} ⏭` : `${p} ❌`,
    );
    return projets.join(' · ');
  }
  if (r.issues.every((i) => i === 'ignoré')) return '⏭ Ignoré';
  return r.issues.length > 1 ? `✅ Réussi (${r.issues.length} variantes)` : '✅ Réussi';
}

const lien = (cas: CasDeTest) =>
  `[${path.basename(cas.fichier)}:${cas.ligne}](../${cas.fichier}#L${cas.ligne})`;

function tableau(cas: CasDeTest[]): string {
  const lignes = [
    '| ID | Cas testé et résultat attendu | Emplacement | Statut |',
    '| --- | --- | --- | --- |',
  ];
  for (const c of cas) {
    const intitule =
      echapper(c.intitule.replace(/%[sdio#j]/g, '…')) + (c.parametre ? ' _(paramétré)_' : '');
    lignes.push(`| ${c.id} | ${intitule} | ${lien(c)} | ${statutDe(c)} |`);
  }
  return lignes.join('\n');
}

/** Regroupe par fichier, puis par bloc describe. */
function sections(cas: CasDeTest[], niveau: string): string {
  const parFichier = new Map<string, CasDeTest[]>();
  for (const c of cas) parFichier.set(c.fichier, [...(parFichier.get(c.fichier) ?? []), c]);
  return [...parFichier]
    .map(([fichier, liste]) => {
      const suites = [...new Set(liste.map((c) => c.suite).filter(Boolean))];
      const titre = path.basename(fichier) + (suites.length ? ` : ${suites.join(' · ')}` : '');
      return `${niveau} ${echapper(titre)}\n\nFichier : [${fichier}](../${fichier})\n\n${tableau(liste)}`;
    })
    .join('\n\n');
}

const compter = (cas: CasDeTest[]) => {
  let executions = 0;
  let reussies = 0;
  let echouees = 0;
  let ignorees = 0;
  let nonExecutes = 0;
  for (const c of cas) {
    const r = resultats.get(cle(c.categorie, c.id));
    if (!r) {
      nonExecutes++;
      continue;
    }
    executions += r.issues.length;
    reussies += r.issues.filter((i) => i === 'réussi').length;
    echouees += r.issues.filter((i) => i === 'échoué').length;
    ignorees += r.issues.filter((i) => i === 'ignoré').length;
  }
  return { cas: cas.length, executions, reussies, echouees, ignorees, nonExecutes };
};

const CATEGORIES: Categorie[] = ['Unitaires', 'Intégration', 'Sécurité', 'End-to-end'];
const parCategorie = (c: Categorie) => inventaire.filter((x) => x.categorie === c);
const dateExecution = dates.length
  ? new Date(Math.min(...dates)).toLocaleString('fr-FR', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'Europe/Paris',
    })
  : 'aucune exécution trouvée dans rapports-tests/';
const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
  cwd: ROOT,
  encoding: 'utf8',
}).trim();

const cles = inventaire.map((c) => cle(c.categorie, c.id));
const doublons = [...new Set(cles.filter((k, i) => cles.indexOf(k) !== i))].map(
  (k) => k.split('|')[1],
);
const sansId = inventaire.filter((c) => c.id === '(sans identifiant)');

const synthese = [
  '| Catégorie | Cas de test | Exécutions | Réussies | Échouées | Ignorées | Non exécutés |',
  '| --- | --- | --- | --- | --- | --- | --- |',
  ...CATEGORIES.map((cat) => {
    const s = compter(parCategorie(cat));
    return `| ${cat} | ${s.cas} | ${s.executions} | ${s.reussies} | ${s.echouees} | ${s.ignorees} | ${s.nonExecutes} |`;
  }),
  `| Performance | ${perf.length} | ${perf.length} | ${perf.filter((p) => p.statut.includes('✅')).length} | ${perf.filter((p) => !p.statut.includes('✅')).length} | 0 | 0 |`,
].join('\n');

const cahier = `# Cahier de tests

> **Fichier généré** par \`npm run docs:tests\` (script [docs/outils/cahier-de-tests.ts](outils/cahier-de-tests.ts)) : ne pas le modifier à la main.
> Les cas viennent des fichiers de test, les statuts de la dernière exécution (${dateExecution}, commit \`${commit}\`).
> Preuves d'exécution et captures : [fiches de tests](fiches-de-tests/README.md). Stratégie, anomalies et risques : [rapport qualité](rapport-qualite.md).

## 1. Conventions

**Identifiants.** Chaque test porte un identifiant unique au début de son titre : \`UT-…\` (unitaire), \`IT-…\` (intégration), \`SEC-…\` (sécurité), \`E2E-…\` (end-to-end), \`PERF-…\` (performance). Le segment du milieu indique le domaine : \`AUTH\` comptes, \`TASK\` tâches, \`PROJ\` projets, \`MEMB\` membres, \`DASH\` tableau de bord, \`UI\` kit d'interface, \`FRONT\` écran React, etc. Rechercher l'identifiant dans le dépôt mène au test.

**Colonnes.** _Cas testé et résultat attendu_ reprend le titre du test, qui décrit la situation et le comportement attendu. _Statut_ est le résultat obtenu lors de l'exécution ci-dessus : ✅ conforme à l'attendu, ❌ écart (le message d'erreur est dans les rapports), ⏭ ignoré volontairement, ❔ non exécuté. Un test _paramétré_ est exécuté pour plusieurs jeux de données. Les tests E2E sont exécutés sur ordinateur (\`desktop\`) et sur mobile (\`mobile\`, Pixel 7).

**Préconditions et données, par catégorie.**

| Catégorie | Environnement | Données | Outils | Commande |
| --- | --- | --- | --- | --- |
| Unitaires | Node.js (jsdom pour le front), aucun réseau ni base | Valeurs construites dans chaque test, API simulée côté front | Vitest, Testing Library | \`npm run test:unit\` |
| Intégration | API Express complète, base PostgreSQL \`taskflow_test\` | Base vidée avant chaque test, données créées par \`backend/tests/helpers/factories.ts\` | Vitest, Supertest | \`npm run test:integration\` |
| Sécurité | Comme l'intégration | Scène d'attaque recréée avant chaque fichier | Vitest, Supertest | \`npm run test:security\` |
| End-to-end | Application lancée par \`docker compose up\` | Données de démo rechargées avant l'exécution (\`backend/prisma/seed.ts\`) ; comptes jetables créés par le formulaire d'inscription | Playwright (Chromium) | \`npm run test:e2e\` |
| Performance | API et base dédiée \`taskflow_perf\` | 10 500 tâches, 21 projets, 81 utilisateurs (\`perf/donnees.ts\`) | k6 | \`npm run test:perf\` |

## 2. Synthèse

${synthese}
${doublons.length ? `\n⚠️ Identifiants en double : ${doublons.join(', ')}.\n` : ''}${sansId.length ? `\n⚠️ ${sansId.length} test(s) sans identifiant.\n` : ''}
## 3. Tests unitaires

${['shared', 'backend', 'frontend']
  .map((paquet) => {
    const cas = parCategorie('Unitaires').filter((c) => c.paquet === paquet);
    return `### 3.${['shared', 'backend', 'frontend'].indexOf(paquet) + 1}. \`${paquet}\` (${cas.length} cas)\n\n${sections(cas, '####')}`;
  })
  .join('\n\n')}

## 4. Tests d'intégration

${sections(parCategorie('Intégration'), '###')}

## 5. Tests de sécurité

${sections(parCategorie('Sécurité'), '###')}

## 6. Tests end-to-end

Étapes détaillées, données et captures de chaque scénario : [fiche E2E](fiches-de-tests/e2e.md).

${sections(parCategorie('End-to-end'), '###')}

## 7. Tests de performance

Repris de [perf/RESULTATS.md](../perf/RESULTATS.md) (exécution du ${perfDate ?? '?'}), qui détaille aussi les temps de réponse et l'analyse.

| ID | Objectif | Charge | Seuils (résultat attendu) | Résultat obtenu | Statut |
| --- | --- | --- | --- | --- | --- |
${perf.map((p) => `| ${p.id} | ${p.objectif} | ${p.charge} | ${p.seuils} | ${p.obtenu} | ${p.statut} |`).join('\n')}
`;

fs.writeFileSync(CAHIER, cahier);

// Synthèse chiffrée pour les fiches (couverture comprise).
const couverture = (dossier: string) => {
  const p = path.join(RAPPORTS, dossier, 'coverage-summary.json');
  if (!fs.existsSync(p)) return null;
  const t = (JSON.parse(fs.readFileSync(p, 'utf8')) as { total: Record<string, { pct: number }> })
    .total;
  const pct = (m: string) => `${t[m]!.pct.toLocaleString('fr-FR')} %`;
  return `${pct('lines')} | ${pct('branches')} | ${pct('functions')} | ${pct('statements')}`;
};
const parPaquet = (paquet: string) =>
  compter(parCategorie('Unitaires').filter((c) => c.paquet === paquet));
const ligne = (nom: string, s: ReturnType<typeof compter>) =>
  `| ${nom} | ${s.cas} | ${s.executions} | ${s.reussies} | ${s.echouees} | ${s.ignorees} |`;

const resultatsMd = `# Résultats de la dernière exécution

> **Fichier généré** par \`npm run docs:tests\` à partir des rapports de \`rapports-tests/\`.
> Exécution du ${dateExecution}, commit \`${commit}\`.

| Suite | Cas de test | Exécutions | Réussies | Échouées | Ignorées |
| --- | --- | --- | --- | --- | --- |
${ligne('Unitaires `shared`', parPaquet('shared'))}
${ligne('Unitaires `backend`', parPaquet('backend'))}
${ligne('Unitaires `frontend`', parPaquet('frontend'))}
${ligne('Intégration', compter(parCategorie('Intégration')))}
${ligne('Sécurité', compter(parCategorie('Sécurité')))}
${ligne('End-to-end (desktop + mobile)', compter(parCategorie('End-to-end')))}

## Couverture du code

| Périmètre | Lignes | Branches | Fonctions | Instructions |
| --- | --- | --- | --- | --- |
| Backend (unitaires + intégration) | ${couverture('couverture-backend') ?? 'non mesurée'} |
| Frontend (unitaires) | ${couverture('couverture-frontend') ?? 'non mesurée'} |

## Captures des tests E2E

${captures.map((c) => `- **${c.id}** (${c.projet}) : [${c.nom}](captures/${c.fichier})`).join('\n')}
`;
fs.writeFileSync(path.join(FICHES, 'resultats.md'), resultatsMd);

console.log(
  `Cahier : ${inventaire.length} cas + ${perf.length} PERF, ${resultats.size} identifiants avec résultat, ` +
    `${captures.length} captures. Doublons : ${doublons.length}, sans identifiant : ${sansId.length}.`,
);
