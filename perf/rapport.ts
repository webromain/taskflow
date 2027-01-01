/** Mise en forme des résultats k6 : console, perf/results/ et perf/RESULTATS.md. */

/** Résumé écrit par chaque scénario (fonction resumer() de perf/lib/commun.js). */
export interface Resume {
  id: string;
  titre: string;
  objectif: string;
  charge: string;
  seuils: { metrique: string; expression: string; observe: number; ok: boolean }[];
  seuilsCalcules: { libelle: string; observe: string; ok: boolean }[];
  remarque: string | null;
  mesures: {
    requetes: number;
    debit: number;
    tauxErreur: number;
    verificationsOk: number;
    verificationsKo: number;
    dureeMs: Record<string, number>;
    octetsRecus: number;
    dureeTestMs: number;
  };
}

export const reussi = (r: Resume) => [...r.seuils, ...r.seuilsCalcules].every((s) => s.ok);

const nombre = (n: number, decimales = 0) =>
  n.toLocaleString('fr-FR', { maximumFractionDigits: decimales }).replace(/\s/g, ' ');
const pourcent = (taux: number) => `${nombre(taux * 100, 2)} %`;

/** Seuil k6 → texte lisible : « p95 [page:100] < 500 ms ». */
function lireSeuil({ metrique, expression, observe }: Resume['seuils'][number]) {
  const [, nom = metrique, groupe] = /^(\w+)(?:\{(.+)\})?$/.exec(metrique) ?? [];
  const [, statistique = '', operateur = '', limite = ''] =
    /^(.+?)([<>=!]+)(.+)$/.exec(expression) ?? [];
  const signe = operateur === '==' ? '=' : operateur;
  const cible = groupe ? ` [${groupe}]` : '';
  const borne = Number(limite);
  if (nom === 'http_req_duration') {
    const libelle = `${statistique.replace(/[()]/g, '')}${cible}`;
    return {
      seuil: `${libelle} ${signe} ${borne} ms`,
      obtenu: `${libelle} = ${nombre(observe)} ms`,
    };
  }
  const libelles: Record<string, string> = {
    http_req_failed: 'requêtes en erreur',
    checks: 'vérifications réussies',
  };
  const libelle = libelles[nom];
  if (libelle) {
    return {
      seuil: `${libelle} ${signe} ${pourcent(borne)}`,
      obtenu: `${libelle} = ${pourcent(observe)}`,
    };
  }
  const autre = nom === 'dropped_iterations' ? 'envois manqués' : nom;
  return { seuil: `${autre}${cible} ${signe} ${limite}`, obtenu: `${autre}${cible} = ${observe}` };
}

/** Seuils et résultats d'un scénario, chacun marqué ❌ s'il n'est pas respecté. */
export function lignes(r: Resume): { seuil: string; obtenu: string; ok: boolean }[] {
  return [
    // http_reqs{…} count>0 ne sert qu'à obtenir le débit de chaque palier (PERF-06).
    ...r.seuils
      .filter((s) => !s.metrique.startsWith('http_reqs{'))
      // k6 ne garantit pas l'ordre : paliers et pages dans l'ordre croissant.
      .sort((a, b) => a.metrique.localeCompare(b.metrique, 'fr', { numeric: true }))
      .map((s) => ({ ...lireSeuil(s), ok: s.ok })),
    ...r.seuilsCalcules.map((s) => ({ seuil: s.libelle, obtenu: s.observe, ok: s.ok })),
  ];
}

export function tableau(resumes: Resume[]): string {
  const rangees = resumes.map((r) => {
    const details = lignes(r);
    const obtenu = details.map((d) => (d.ok ? d.obtenu : `**${d.obtenu}** ❌`));
    obtenu.push(`${nombre(r.mesures.requetes)} requêtes, ${nombre(r.mesures.debit, 1)} req/s`);
    if (r.remarque) obtenu.push(r.remarque);
    return [
      r.id,
      `**${r.titre}** : ${r.objectif}`,
      r.charge,
      details.map((d) => d.seuil).join('<br>'),
      obtenu.join('<br>'),
      reussi(r) ? '✅ Conforme' : '❌ Non conforme',
    ];
  });
  return [
    ['ID', 'Objectif', 'Charge', 'Seuils', 'Résultat obtenu', 'Statut'],
    Array.from({ length: 6 }, () => '---'),
    ...rangees,
  ]
    .map((cellules) => `| ${cellules.join(' | ')} |`)
    .join('\n');
}

/** Temps de réponse toutes requêtes confondues, pour situer les percentiles. */
export function tableauDesTemps(resumes: Resume[]): string {
  const ms = (n: number | undefined) => (n === undefined ? '-' : nombre(n));
  return [
    '| ID | Moyenne (ms) | Médiane (ms) | p95 (ms) | p99 (ms) | Maximum (ms) | Vérifications |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...resumes.map(({ id, mesures: { dureeMs: d, verificationsOk: ok, verificationsKo: ko } }) => {
      const temps = [d.avg, d.med, d['p(95)'], d['p(99)'], d.max].map(ms).join(' | ');
      return `| ${id} | ${temps} | ${nombre(ok)} réussies, ${nombre(ko)} en échec |`;
    }),
  ].join('\n');
}

const DEBUT_ANALYSE = '## Analyse';

/**
 * Contenu de RESULTATS.md. La partie « Analyse », rédigée à la main, est reprise de la version
 * précédente ; tout ce qui la précède est regénéré.
 */
export function fichierResultats(
  resumes: Resume[],
  contexte: Record<string, string>,
  precedent: string,
): string {
  const position = precedent.indexOf(DEBUT_ANALYSE);
  const analyse = position === -1 ? `${DEBUT_ANALYSE}\n\nÀ rédiger.\n` : precedent.slice(position);
  const conformes = resumes.filter(reussi).length;
  return `# Résultats des tests de performance

> Fichier généré par \`npm run test:perf -- --resultats\` à partir d'une exécution réelle.
> Seule la partie « Analyse » est rédigée à la main. Mode d'emploi : [README.md](README.md).

**${conformes} scénarios conformes sur ${resumes.length}.**

## Conditions de l'exécution

${Object.entries(contexte)
  .map(([cle, valeur]) => `- **${cle}** : ${valeur}`)
  .join('\n')}

## Résultats

${tableau(resumes)}

## Temps de réponse détaillés

${tableauDesTemps(resumes)}

${analyse}`;
}
