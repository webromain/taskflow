/**
 * Jeu de données de démonstration (propriétaire : Romain).
 *
 *   docker compose exec backend npm run db:seed     (dans le conteneur, recommandé)
 *   npm run db:seed -w backend                      (depuis la machine hôte)
 *
 * ⚠️ Vide puis recrée toutes les données de la base ciblée. Refusé si NODE_ENV=production.
 * Les échéances sont calculées par rapport au jour d'exécution : il y a toujours des tâches
 * « en retard » et « à échéance proche » à montrer.
 */
import '../src/loadEnv'; // hors Docker : lit le .env racine (n'écrase pas les variables déjà définies)
import { PrismaClient, type Prisma } from '@prisma/client';
import { pathToFileURL } from 'node:url';
import { hashPassword } from '../src/lib/password';

export const DEMO_PASSWORD = 'Demo1234';

export const DEMO_USERS = [
  { key: 'alice', name: 'Alice Martin', email: 'alice@taskflow.dev' },
  { key: 'bob', name: 'Bob Durand', email: 'bob@taskflow.dev' },
  { key: 'chloe', name: 'Chloé Bernard', email: 'chloe@taskflow.dev' },
  { key: 'david', name: 'David Petit', email: 'david@taskflow.dev' },
] as const;

type UserKey = (typeof DEMO_USERS)[number]['key'];

/** Date "AAAA-MM-JJ" décalée de `days` jours par rapport à `today` (minuit UTC). */
function day(today: Date, days: number): Date {
  const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

/** Vide toutes les tables métier (ordre compatible avec les clés étrangères). */
async function wipe(prisma: PrismaClient) {
  await prisma.$transaction([
    prisma.comment.deleteMany(),
    prisma.taskLabel.deleteMany(),
    prisma.label.deleteMany(),
    prisma.task.deleteMany(),
    prisma.projectMember.deleteMany(),
    prisma.project.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

export interface SeedSummary {
  users: number;
  projects: number;
  tasks: number;
}

export async function seed(prisma: PrismaClient, today = new Date()): Promise<SeedSummary> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed refusé en production');
  }
  await wipe(prisma);

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const users = {} as Record<UserKey, { id: string }>;
  for (const u of DEMO_USERS) {
    users[u.key] = await prisma.user.create({
      data: { name: u.name, email: u.email, passwordHash },
      select: { id: true },
    });
  }
  const { alice, bob, chloe, david } = users;

  const site = await prisma.project.create({
    data: {
      name: 'Site vitrine',
      description: 'Refonte du site de l’agence',
      endDate: day(today, 21),
      createdById: alice.id,
      members: {
        create: [
          { userId: alice.id, role: 'ADMIN' },
          { userId: bob.id, role: 'MEMBER' },
          { userId: chloe.id, role: 'MEMBER' },
        ],
      },
    },
  });
  const mobile = await prisma.project.create({
    data: {
      name: 'Application mobile',
      description: 'Première version iOS / Android',
      endDate: day(today, 45),
      createdById: bob.id,
      members: {
        create: [
          { userId: bob.id, role: 'ADMIN' },
          { userId: alice.id, role: 'MEMBER' },
          { userId: david.id, role: 'MEMBER' },
        ],
      },
    },
  });
  const infra = await prisma.project.create({
    data: {
      name: 'Migration serveurs',
      description: null,
      createdById: chloe.id,
      members: {
        create: [
          { userId: chloe.id, role: 'ADMIN' },
          { userId: alice.id, role: 'ADMIN' },
        ],
      },
    },
  });

  const t = (
    creator: { id: string },
    title: string,
    data: Omit<Prisma.TaskUncheckedCreateInput, 'title' | 'creatorId'> = {},
  ): Prisma.TaskUncheckedCreateInput => ({ title, creatorId: creator.id, ...data });

  const tasks: Prisma.TaskUncheckedCreateInput[] = [
    // --- Site vitrine ---
    t(alice, 'Rédiger le cahier des charges', {
      description: 'Pages, cibles, contraintes techniques.',
      projectId: site.id,
      assigneeId: alice.id,
      status: 'DONE',
      priority: 'HIGH',
      dueDate: day(today, -10),
    }),
    t(alice, 'Maquettes de la page d’accueil', {
      projectId: site.id,
      assigneeId: chloe.id,
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      dueDate: day(today, -2),
    }),
    t(bob, 'Intégrer le formulaire de contact', {
      projectId: site.id,
      assigneeId: bob.id,
      status: 'TODO',
      dueDate: day(today, 1),
    }),
    t(alice, 'Optimiser les images', {
      projectId: site.id,
      assigneeId: bob.id,
      status: 'TODO',
      priority: 'LOW',
      dueDate: day(today, 3),
    }),
    t(chloe, 'Relire les textes juridiques', {
      projectId: site.id,
      status: 'TODO',
      dueDate: day(today, 12),
    }),
    t(alice, 'Mettre en place les statistiques de visite', {
      projectId: site.id,
      status: 'TODO',
      priority: 'LOW',
    }),
    // --- Application mobile ---
    t(bob, 'Choisir le framework mobile', {
      projectId: mobile.id,
      assigneeId: bob.id,
      status: 'DONE',
      dueDate: day(today, -20),
    }),
    t(bob, 'Écran de connexion', {
      projectId: mobile.id,
      assigneeId: alice.id,
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      dueDate: day(today, 0),
    }),
    t(bob, 'Notifications push', {
      projectId: mobile.id,
      assigneeId: david.id,
      status: 'TODO',
      priority: 'NORMAL',
      dueDate: day(today, -5),
    }),
    t(david, 'Tests sur appareils Android', {
      projectId: mobile.id,
      assigneeId: david.id,
      status: 'TODO',
      dueDate: day(today, 9),
    }),
    t(alice, 'Publier sur les stores', {
      projectId: mobile.id,
      status: 'TODO',
      priority: 'HIGH',
      dueDate: day(today, 40),
    }),
    // --- Migration serveurs ---
    t(chloe, 'Inventaire des serveurs', {
      projectId: infra.id,
      assigneeId: chloe.id,
      status: 'DONE',
      dueDate: day(today, -3),
    }),
    t(chloe, 'Sauvegarde des bases de données', {
      projectId: infra.id,
      assigneeId: alice.id,
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      dueDate: day(today, 2),
    }),
    t(alice, 'Planifier la bascule DNS', {
      projectId: infra.id,
      status: 'TODO',
      priority: 'NORMAL',
    }),
    // --- Tâches personnelles ---
    t(alice, 'Préparer l’entretien annuel', {
      assigneeId: alice.id,
      status: 'TODO',
      priority: 'NORMAL',
      dueDate: day(today, 2),
    }),
    t(alice, 'Renouveler le certificat SSL', {
      description: 'Expire bientôt : ne pas oublier.',
      status: 'TODO',
      priority: 'HIGH',
      dueDate: day(today, -1),
    }),
    t(alice, 'Lire la doc de Prisma', { status: 'DONE', priority: 'LOW' }),
    t(bob, 'Mettre à jour mon profil', { status: 'TODO', priority: 'LOW' }),
    t(david, 'Installer l’environnement de développement', {
      assigneeId: david.id,
      status: 'IN_PROGRESS',
    }),
  ];

  await prisma.task.createMany({ data: tasks });

  return { users: DEMO_USERS.length, projects: 3, tasks: tasks.length };
}

// Exécution directe (npm run db:seed) : pas lors d'un import depuis les tests.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const prisma = new PrismaClient();
  seed(prisma)
    .then((s) => {
      console.log(
        `Données de démo créées : ${s.users} utilisateurs, ${s.projects} projets, ${s.tasks} tâches.`,
      );
      console.log(
        `Connexion : ${DEMO_USERS.map((u) => u.email).join(', ')} / mot de passe ${DEMO_PASSWORD}`,
      );
    })
    .catch((err: unknown) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
