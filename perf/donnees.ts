/**
 * Jeu de données des tests de performance : 10 000 tâches de projet + 500 tâches personnelles.
 *
 * Utilisé par perf/lancer.ts. ⚠️ Vide la base ciblée : refusé si son nom ne contient pas « perf ».
 *
 * Les données sont pseudo-aléatoires mais REPRODUCTIBLES (graine fixe) ; seules les dates
 * dépendent du jour d'exécution. Les résultats attendus (totaux, compteurs) sont calculés ici,
 * en JavaScript, sans passer par l'API : les scénarios vérifient ainsi que les réponses sont
 * justes, et pas seulement rapides.
 */
import { PrismaClient, type Prisma } from '@prisma/client';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from '@taskflow/shared';
import { signSessionToken } from '../backend/src/lib/jwt';
import { hashPassword } from '../backend/src/lib/password';
import {
  addDays,
  isDueSoon,
  isOverdue,
  todayDateOnly,
} from '../backend/src/modules/tasks/task.rules';

const NB_PROJETS = 20;
const TACHES_PAR_PROJET = 500;
const NB_MEMBRES = 50;
const TACHES_PERSO_PAR_MEMBRE = 10;
const NB_AUTEURS = 30;
const TAILLE_LOT = 1000;

/** Mot de passe commun des comptes fictifs (base dédiée et locale uniquement). */
const MOT_DE_PASSE = 'Perf12345';

type Compteurs = Record<TaskStatus, number>;

export interface Utilisateur {
  id: string;
  email: string;
  /** Cookie de session déjà signé : seuls PERF-05 et PERF-11 passent par /auth/login. */
  jeton: string;
  projets: string[];
  /** Ce que l'API doit renvoyer pour cet utilisateur. */
  attendu: { total: number; compteurs: Compteurs; enRetard: number; aEcheanceProche: number };
}

/** Transmis aux scripts k6 par la variable d'environnement PERF_DONNEES (jamais écrit sur disque). */
export interface Donnees {
  /** Jour (UTC) du calcul des attendus : retards et échéances proches en dépendent. */
  jour: string;
  motDePasse: string;
  /** Membre de tous les projets : voit exactement 10 000 tâches (cas le plus lourd). */
  chef: Utilisateur;
  /** Utilisateurs ordinaires, en LECTURE SEULE : leurs totaux restent vrais pendant toute la campagne. */
  membres: Utilisateur[];
  /** Comptes qui écrivent, uniquement dans le projet « bac à sable » que les autres ne voient pas. */
  auteurs: Utilisateur[];
  bacASable: string;
  projets: { id: string; nom: string; membres: number; compteurs: Compteurs }[];
  /** Combinaisons de 3 filtres et recherches, avec le total attendu pour le chef. */
  filtres: { requete: string; total: number }[];
  recherches: { q: string; total: number }[];
}

/** Garde-fou : la préparation VIDE la base, on n'accepte donc qu'une base dédiée. */
export function verifierBasePerf(url: string): string {
  const nom = decodeURIComponent(new URL(url).pathname.slice(1));
  if (!/(^|_)perf(_|$)/.test(nom)) {
    throw new Error(
      `Base « ${nom} » refusée : elle serait vidée. Son nom doit contenir « perf » (ex. taskflow_perf).`,
    );
  }
  return nom;
}

/** Générateur pseudo-aléatoire à graine fixe (mulberry32) : même suite à chaque exécution. */
function creerAlea(graine: number) {
  let etat = graine;
  const reel = () => {
    etat = (etat + 0x6d2b79f5) | 0;
    let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entier = (min: number, max: number) => min + Math.floor(reel() * (max - min + 1));
  const parmi = <T>(liste: readonly T[]): T => liste[entier(0, liste.length - 1)] as T;
  /** Identifiant de 25 caractères non ordonné, comme un cuid. */
  const id = () => `c${Array.from({ length: 24 }, () => entier(0, 35).toString(36)).join('')}`;
  return { reel, entier, parmi, id };
}

const VERBES = ['Corriger', 'Rédiger', 'Tester', 'Relire', 'Planifier', 'Livrer', 'Optimiser'];
const SUJETS = [
  'le formulaire de contact',
  'la page de connexion',
  'le rapport mensuel',
  'les maquettes mobiles',
  'la documentation technique',
  'le module de paiement',
  'les sauvegardes de la base',
  'le tableau de bord',
];
/** Sujet volontairement rare (environ 0,5 % des tâches). */
const SUJET_RARE = 'le registre RGPD';

type Tache = Prisma.TaskCreateManyInput & {
  status: TaskStatus;
  priority: TaskPriority;
  projectId: string | null;
  assigneeId: string | null;
  jourEcheance: string | null;
};

/** Répartition plausible : l'essentiel des échéances passées est terminé, le futur reste à faire. */
function tirerStatut(alea: ReturnType<typeof creerAlea>, ecart: number | null): TaskStatus {
  const r = alea.reel();
  if (ecart === null) return alea.parmi(TASK_STATUSES);
  if (ecart < 0) return r < 0.92 ? 'DONE' : r < 0.96 ? 'IN_PROGRESS' : 'TODO';
  return r < 0.1 ? 'DONE' : r < 0.4 ? 'IN_PROGRESS' : 'TODO';
}

function compter(taches: Tache[]): Compteurs {
  const compteurs: Compteurs = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
  for (const t of taches) compteurs[t.status]++;
  return compteurs;
}

/** Vide la base puis insère le jeu de données. */
export async function preparerDonnees(url: string, secretJwt: string): Promise<Donnees> {
  verifierBasePerf(url);
  const alea = creerAlea(20270103);
  const maintenant = Date.now();
  const jour = todayDateOnly();

  const creerComptes = (prefixe: string, nombre: number) =>
    Array.from({ length: nombre }, (_, i) => ({
      id: alea.id(),
      name: `Perf ${prefixe} ${i + 1}`,
      email: `${prefixe}${i + 1}@perf.test`,
      projets: [] as string[],
    }));
  const [chef] = creerComptes('chef', 1) as [ReturnType<typeof creerComptes>[number]];
  const membres = creerComptes('membre', NB_MEMBRES);
  const auteurs = creerComptes('auteur', NB_AUTEURS);
  const comptes = [chef, ...membres, ...auteurs];

  const projets = Array.from({ length: NB_PROJETS }, (_, i) => ({
    id: alea.id(),
    nom: `Projet perf ${i + 1}`,
  }));
  const bacASable = { id: alea.id(), nom: 'Bac à sable' };

  // Le chef est dans tous les projets, chaque membre dans 3, chaque auteur dans 1 + le bac à sable.
  chef.projets = projets.map((p) => p.id);
  const projet = (i: number) => projets[i % NB_PROJETS]!.id;
  membres.forEach((m, i) => (m.projets = [projet(i), projet(i + 7), projet(i + 13)]));
  auteurs.forEach((a, i) => (a.projets = [projet(i), bacASable.id]));

  const creerTache = (projectId: string | null, createur: string, responsable: string | null) => {
    const ecart = alea.reel() < 0.1 ? null : alea.entier(-90, 30);
    const jourEcheance = ecart === null ? null : addDays(jour, ecart);
    const createdAt = new Date(maintenant - alea.entier(1, 180 * 86_400) * 1000);
    const sujet = alea.reel() < 0.005 ? SUJET_RARE : alea.parmi(SUJETS);
    return {
      id: alea.id(),
      title: `${alea.parmi(VERBES)} ${sujet} n°${alea.entier(1, 9999)}`,
      description:
        alea.reel() < 0.5 ? null : 'Tâche générée pour les tests de performance. '.repeat(3),
      status: tirerStatut(alea, ecart),
      priority: alea.parmi(TASK_PRIORITIES),
      dueDate: jourEcheance === null ? null : new Date(`${jourEcheance}T00:00:00.000Z`),
      projectId,
      creatorId: createur,
      assigneeId: responsable,
      createdAt,
      updatedAt: new Date(alea.entier(createdAt.getTime(), maintenant)),
      jourEcheance,
    } satisfies Tache;
  };

  const taches: Tache[] = [];
  for (const { id } of projets) {
    const equipe = comptes.filter((c) => c.projets.includes(id)).map((c) => c.id);
    for (let i = 0; i < TACHES_PAR_PROJET; i++) {
      const responsable = alea.reel() < 0.2 ? null : alea.parmi(equipe);
      taches.push(creerTache(id, alea.parmi(equipe), responsable));
    }
  }
  for (const m of membres) {
    for (let i = 0; i < TACHES_PERSO_PAR_MEMBRE; i++) taches.push(creerTache(null, m.id, m.id));
  }

  await inserer(url, comptes, [...projets, bacASable], taches);

  // --- Résultats attendus ---
  const enRetard = (t: Tache) => isOverdue({ dueDate: t.jourEcheance, status: t.status }, jour);
  const proche = (t: Tache) => isDueSoon({ dueDate: t.jourEcheance, status: t.status }, jour);

  const decrire = async (c: (typeof comptes)[number]): Promise<Utilisateur> => {
    const visibles = taches.filter(
      (t) =>
        t.creatorId === c.id ||
        t.assigneeId === c.id ||
        (t.projectId !== null && c.projets.includes(t.projectId)),
    );
    return {
      id: c.id,
      email: c.email,
      jeton: await signSessionToken(c.id, secretJwt),
      projets: c.projets,
      attendu: {
        total: visibles.length,
        compteurs: compter(visibles),
        enRetard: visibles.filter(enRetard).length,
        aEcheanceProche: visibles.filter(proche).length,
      },
    };
  };

  const duChef = taches.filter((t) => t.projectId !== null);
  const total = (garder: (t: Tache) => boolean) => duChef.filter(garder).length;
  const contient = (t: Tache, q: string) => t.title.toLowerCase().includes(q.toLowerCase());
  const [p1] = projets as [(typeof projets)[number]];
  const [m1] = membres as [(typeof membres)[number]];

  return {
    jour,
    motDePasse: MOT_DE_PASSE,
    chef: await decrire(chef),
    membres: await Promise.all(membres.map(decrire)),
    auteurs: await Promise.all(auteurs.map(decrire)),
    bacASable: bacASable.id,
    projets: projets.map((p) => ({
      ...p,
      membres: comptes.filter((c) => c.projets.includes(p.id)).length,
      compteurs: compter(taches.filter((t) => t.projectId === p.id)),
    })),
    filtres: [
      {
        requete: `status=IN_PROGRESS&priority=HIGH&projectId=${p1.id}`,
        total: total(
          (t) => t.status === 'IN_PROGRESS' && t.priority === 'HIGH' && t.projectId === p1.id,
        ),
      },
      {
        requete: `status=DONE&priority=NORMAL&assigneeId=${m1.id}`,
        total: total(
          (t) => t.status === 'DONE' && t.priority === 'NORMAL' && t.assigneeId === m1.id,
        ),
      },
      {
        requete: 'status=TODO&priority=LOW&assigneeId=none',
        total: total((t) => t.status === 'TODO' && t.priority === 'LOW' && t.assigneeId === null),
      },
      {
        requete: 'status=DONE&priority=HIGH&q=rapport&sort=dueDate',
        total: total((t) => t.status === 'DONE' && t.priority === 'HIGH' && contient(t, 'rapport')),
      },
    ],
    // Mot fréquent (casse différente), mot rare, aucun résultat.
    recherches: ['FORMULAIRE', 'rgpd', 'introuvable'].map((q) => ({
      q,
      total: total((t) => contient(t, q)),
    })),
  };
}

async function inserer(
  url: string,
  comptes: { id: string; name: string; email: string; projets: string[] }[],
  projets: { id: string; nom: string }[],
  taches: Tache[],
) {
  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    const passwordHash = await hashPassword(MOT_DE_PASSE);
    await prisma.$executeRaw`TRUNCATE TABLE "User", "Project", "Label" CASCADE`;
    await prisma.user.createMany({
      data: comptes.map(({ id, name, email }) => ({ id, name, email, passwordHash })),
    });
    const proprietaire = (projectId: string) =>
      comptes.find((c) => c.projets.includes(projectId))!.id;
    await prisma.project.createMany({
      data: projets.map((p) => ({ id: p.id, name: p.nom, createdById: proprietaire(p.id) })),
    });
    await prisma.projectMember.createMany({
      data: comptes.flatMap((c) =>
        c.projets.map((projectId) => ({
          projectId,
          userId: c.id,
          role: proprietaire(projectId) === c.id ? ('ADMIN' as const) : ('MEMBER' as const),
        })),
      ),
    });
    for (let i = 0; i < taches.length; i += TAILLE_LOT) {
      await prisma.task.createMany({
        data: taches.slice(i, i + TAILLE_LOT).map(({ jourEcheance: _, ...tache }) => tache),
      });
    }
    // Statistiques à jour tout de suite : sinon PostgreSQL choisit ses plans à l'aveugle.
    await prisma.$executeRaw`VACUUM ANALYZE`;
  } finally {
    await prisma.$disconnect();
  }
}
