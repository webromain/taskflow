/**
 * Tests de performance (propriétaire : Nicolas). Mode d'emploi : perf/README.md
 *
 *   npm run test:perf                                  tous les scénarios
 *   npm run test:perf -- --rapide                      durées réduites
 *   npm run test:perf -- --scenario PERF-03            un seul scénario (option répétable)
 *   npm run test:perf -- --resultats                   met aussi à jour perf/RESULTATS.md
 *
 * Étapes : base dédiée (créée, migrée, VIDÉE puis remplie) → API sur un port dédié → scénarios k6
 * l'un après l'autre → résumés dans perf/results/ → arrêt de l'API, même en cas d'échec ou de Ctrl+C.
 * Code de sortie : 0 si tous les seuils sont respectés, 1 sinon, 130 si interrompu.
 */
import '../backend/src/loadEnv'; // .env racine : adresse de PostgreSQL
import { type ChildProcess, execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { PrismaClient } from '@prisma/client';
import { type Donnees, preparerDonnees, verifierBasePerf } from './donnees';
import { fichierResultats, lignes, type Resume, reussi, tableau, tableauDesTemps } from './rapport';

/** Version épinglée : mêmes mesures et mêmes options d'une machine à l'autre. */
const IMAGE_K6 = 'grafana/k6:2.4.0';
const PORT = Number(process.env.PERF_PORT ?? 4105);

const DOSSIER = import.meta.dirname;
const BACKEND = path.join(DOSSIER, '../backend');
const SORTIE = path.join(DOSSIER, 'results');
const RESULTATS = path.join(DOSSIER, 'RESULTATS.md');
const CONTENEUR = `taskflow-perf-k6-${process.pid}`;

const { values: options } = parseArgs({
  options: {
    scenario: { type: 'string', multiple: true, short: 's' },
    rapide: { type: 'boolean', default: false },
    resultats: { type: 'boolean', default: false },
  },
});

let api: ChildProcess | undefined;
let k6: ChildProcess | undefined;
let k6DansDocker = false;

/** Appelé à la fin du processus, quelle qu'en soit la cause. Uniquement du code synchrone. */
process.on('exit', () => {
  if (k6) {
    k6.kill('SIGTERM');
    if (k6DansDocker) spawnSync('docker', ['rm', '-f', CONTENEUR], { stdio: 'ignore' });
  }
  api?.kill('SIGTERM');
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    console.error(`\n${signal} reçu : arrêt de k6 et de l'API.`);
    process.exit(130);
  });
}

/**
 * Mise en veille pendant le test (capot fermé...) : l'horloge saute entre deux battements d'une
 * seconde. Les temps mesurés n'ont alors plus aucun sens, l'exécution est abandonnée.
 */
const SAUT_MAX_MS = 15_000;
function surveillerVeille() {
  let dernier = Date.now();
  setInterval(() => {
    const saut = Date.now() - dernier;
    dernier = Date.now();
    if (saut < SAUT_MAX_MS) return;
    console.error(
      `\nÉchec : ordinateur mis en veille pendant ${Math.round(saut / 1000)} s, mesures invalides. ` +
        'Relancer capot ouvert et sur secteur.',
    );
    process.exit(1);
  }, 1000);
}

/** Scénarios demandés, dans l'ordre des identifiants. */
function choisirScenarios(): string[] {
  const fichiers = fs.readdirSync(path.join(DOSSIER, 'scenarios')).sort();
  const demandes = options.scenario?.map((s) => s.toUpperCase());
  if (!demandes) return fichiers;
  const inconnu = demandes.find((id) => !fichiers.some((f) => f.startsWith(`${id}-`)));
  if (inconnu !== undefined) {
    const connus = fichiers.map((f) => f.slice(0, 'PERF-00'.length)).join(', ');
    throw new Error(`Scénario inconnu : ${inconnu}. Scénarios disponibles : ${connus}`);
  }
  return fichiers.filter((f) => demandes.some((id) => f.startsWith(`${id}-`)));
}

/**
 * Base des tests : DATABASE_URL_PERF, ou à défaut celle de DATABASE_URL suffixée par « _perf »
 * (taskflow → taskflow_perf), sur le même serveur. La base de développement n'est jamais utilisée.
 */
function urlBasePerf(): string {
  const { DATABASE_URL_PERF, DATABASE_URL } = process.env;
  if (DATABASE_URL_PERF) return DATABASE_URL_PERF;
  if (!DATABASE_URL) throw new Error('DATABASE_URL manquant : copier .env.example en .env');
  const url = new URL(DATABASE_URL);
  if (!/(^|_)perf$/.test(url.pathname.slice(1))) url.pathname += '_perf';
  return url.href;
}

function migrer(url: string) {
  const prisma = createRequire(import.meta.url).resolve('prisma/build/index.js');
  try {
    // Crée la base si elle n'existe pas.
    execFileSync(process.execPath, [prisma, 'migrate', 'deploy'], {
      cwd: BACKEND,
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    });
  } catch (error) {
    const { stderr } = error as { stderr?: Buffer };
    throw new Error(
      `Migration impossible (le conteneur « db » est-il démarré ?)\n${stderr ?? ''}`,
      {
        cause: error,
      },
    );
  }
}

/** Refuse de mesurer par erreur une autre application déjà présente sur le port. */
function verifierPortLibre(): Promise<void> {
  return new Promise((resolve, reject) => {
    const essai = net.createServer();
    essai.once('error', () =>
      reject(new Error(`Port ${PORT} déjà utilisé : en choisir un autre avec PERF_PORT.`)),
    );
    essai.listen(PORT, () => essai.close(() => resolve()));
  });
}

async function demarrerApi(url: string, secretJwt: string): Promise<void> {
  const journal = fs.openSync(path.join(SORTIE, 'api.log'), 'w');
  api = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    cwd: BACKEND,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(PORT),
      DATABASE_URL: url,
      JWT_SECRET: secretJwt,
    },
    stdio: ['ignore', journal, journal],
  });
  for (let essai = 0; essai < 60; essai++) {
    assurerApiActive();
    const reponse = await fetch(`http://localhost:${PORT}/api/health`).catch(() => null);
    if (reponse?.ok) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('L’API ne répond pas après 30 s : voir perf/results/api.log');
}

function assurerApiActive() {
  if (api?.exitCode !== null || api.signalCode !== null) {
    throw new Error('L’API s’est arrêtée : voir perf/results/api.log');
  }
}

/** k6 installé sur la machine s'il existe, sinon l'image Docker. PERF_K6=docker force l'image. */
function trouverK6(): string {
  const local = process.env.PERF_K6 === 'docker' ? null : spawnSync('k6', ['version']);
  if (local?.status === 0) return `${local.stdout.toString().trim().split(' (')[0]} (local)`;
  if (spawnSync('docker', ['version'], { stdio: 'ignore' }).status !== 0) {
    throw new Error('k6 introuvable : installer k6 ou démarrer Docker');
  }
  k6DansDocker = true;
  return `${IMAGE_K6} (Docker)`;
}

/** Exécute un scénario et renvoie son résumé. */
async function executer(fichier: string, donnees: Donnees): Promise<Resume> {
  const variables = {
    PERF_API: `http://${k6DansDocker ? 'host.docker.internal' : 'localhost'}:${PORT}/api`,
    PERF_RAPIDE: options.rapide ? '1' : '0',
    // Par l'environnement : les jetons n'apparaissent ni sur le disque ni dans la liste des processus.
    PERF_DONNEES: JSON.stringify(donnees),
  };
  const run = ['run', '--quiet', '--no-usage-report'];
  const [commande, args] = k6DansDocker
    ? [
        'docker',
        [
          ...['run', '--rm', '--name', CONTENEUR],
          ...['--add-host', 'host.docker.internal:host-gateway'], // nécessaire sous Linux
          ...['--volume', `${DOSSIER}:/perf:ro`],
          ...Object.keys(variables).flatMap((nom) => ['--env', nom]),
          ...[IMAGE_K6, ...run, `/perf/scenarios/${fichier}`],
        ],
      ]
    : ['k6', [...run, path.join(DOSSIER, 'scenarios', fichier)]];

  const processus = spawn(commande, args, {
    env: { ...process.env, ...variables },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  k6 = processus;
  let sortie = '';
  let erreurs = '';
  processus.stdout.on('data', (d: Buffer) => (sortie += d));
  processus.stderr.on('data', (d: Buffer) => (erreurs = (erreurs + d).slice(-5000)));
  const code = await new Promise<number | null>((resolve, reject) => {
    processus.once('error', reject);
    processus.once('close', resolve);
  });
  k6 = undefined;

  const json = /^@@RESUME@@(.+)$/m.exec(sortie)?.[1];
  // 0 : seuils respectés ; 99 : seuil dépassé. Tout autre code est une erreur du script ou de k6.
  if (json === undefined || (code !== 0 && code !== 99)) {
    throw new Error(`${fichier} : k6 a échoué (code ${code})\n${erreurs}`);
  }
  return JSON.parse(json) as Resume;
}

/** Conditions de mesure, sans nom de machine ni d'utilisateur. */
async function decrireContexte(
  url: string,
  versionK6: string,
  donnees: Donnees,
): Promise<Record<string, string>> {
  const prisma = new PrismaClient({ datasourceUrl: url });
  const [pg] = await prisma.$queryRaw<
    { v: string }[]
  >`SELECT current_setting('server_version') AS v`;
  const taches = await prisma.task.count();
  await prisma.$disconnect();
  const git = (...args: string[]) =>
    spawnSync('git', args, { cwd: DOSSIER }).stdout.toString().trim();
  const modifie = git('status', '--porcelain') !== '' ? ' + modifications non commitées' : '';
  return {
    Date: new Date().toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }),
    Version: `commit ${git('rev-parse', '--short', 'HEAD')}${modifie}`,
    Machine: `${os.cpus()[0]?.model}, ${os.cpus().length} cœurs, ${Math.round(os.totalmem() / 2 ** 30)} Go, ${os.platform()} ${os.arch()}`,
    Logiciels: `Node.js ${process.version}, PostgreSQL ${pg?.v}, k6 ${versionK6}`,
    'Jeu de données': `${taches.toLocaleString('fr-FR').replace(/\s/g, ' ')} tâches, ${donnees.projets.length + 1} projets et ${1 + donnees.membres.length + donnees.auteurs.length} utilisateurs`,
    'Charge de la machine avant le test': `${os.loadavg()[0]?.toFixed(1)} (moyenne sur 1 min, pour ${os.cpus().length} cœurs)`,
  };
}

async function main() {
  const scenarios = choisirScenarios();
  if (options.resultats && (options.rapide || options.scenario)) {
    throw new Error('--resultats exige une exécution complète (ni --rapide, ni --scenario)');
  }
  fs.mkdirSync(SORTIE, { recursive: true });
  const debut = Date.now();

  const url = urlBasePerf();
  const base = verifierBasePerf(url);
  const versionK6 = trouverK6();
  await verifierPortLibre();
  console.log(`Préparation de la base « ${base} »...`);
  migrer(url);
  // Secret tiré au sort à chaque exécution : les jetons ne valent rien ailleurs.
  const secretJwt = randomBytes(32).toString('hex');
  const donnees = await preparerDonnees(url, secretJwt);
  const contexte = await decrireContexte(url, versionK6, donnees);

  console.log(`Démarrage de l'API sur le port ${PORT}...`);
  await demarrerApi(url, secretJwt);
  surveillerVeille();

  const resumes: Resume[] = [];
  for (const fichier of scenarios) {
    console.log(`\n▶ ${fichier.replace('.js', '')}`);
    assurerApiActive();
    const resume = await executer(fichier, donnees);
    resumes.push(resume);
    fs.writeFileSync(path.join(SORTIE, `${resume.id}.json`), JSON.stringify(resume, null, 2));
    for (const l of lignes(resume))
      console.log(`  ${l.ok ? '✅' : '❌'} ${l.obtenu}   (${l.seuil})`);
    if (resume.remarque) console.log(`  ℹ️  ${resume.remarque}`);
  }
  assurerApiActive();

  contexte['Durée totale'] = `${Math.round((Date.now() - debut) / 1000)} s`;
  if (options.rapide) contexte.Mode = 'rapide (durées réduites, résultats indicatifs)';
  fs.writeFileSync(
    path.join(SORTIE, 'resume.json'),
    JSON.stringify({ contexte, resumes }, null, 2),
  );
  const entete = Object.entries(contexte).map(([cle, valeur]) => `- ${cle} : ${valeur}`);
  fs.writeFileSync(
    path.join(SORTIE, 'resume.md'),
    [entete.join('\n'), tableau(resumes), tableauDesTemps(resumes), ''].join('\n\n'),
  );
  if (options.resultats) {
    const precedent = fs.existsSync(RESULTATS) ? fs.readFileSync(RESULTATS, 'utf8') : '';
    fs.writeFileSync(RESULTATS, fichierResultats(resumes, contexte, precedent));
  }

  const echecs = resumes.filter((r) => !reussi(r)).map((r) => r.id);
  console.log(`\n${resumes.length - echecs.length} / ${resumes.length} scénarios conformes.`);
  if (echecs.length > 0) console.log(`Seuils dépassés : ${echecs.join(', ')}`);
  console.log(
    `Détails : perf/results/resume.md${options.resultats ? ' et perf/RESULTATS.md' : ''}`,
  );
  return echecs.length === 0 ? 0 : 1;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(`\nÉchec : ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  },
);
