import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO_PASSWORD, DEMO_USERS, seed } from '../../prisma/seed';
import { verifyPassword } from '../../src/lib/password';
import { prisma } from '../../src/lib/prisma';
import { createUser } from '../helpers/factories';

const TODAY = new Date('2026-12-10T09:00:00.000Z');
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

describe('IT-SEED : jeu de données de démonstration', () => {
  let summary: Awaited<ReturnType<typeof seed>>;

  beforeAll(async () => {
    await createUser({ email: 'ancien@test.local' }); // donnée préexistante, doit disparaître
    summary = await seed(prisma, TODAY);
  });
  afterAll(() => prisma.$disconnect());

  it('IT-SEED-01 : remplace les données existantes par les comptes de démo, mot de passe utilisable', async () => {
    const users = await prisma.user.findMany({ orderBy: { email: 'asc' } });
    expect(users.map((u) => u.email)).toEqual(DEMO_USERS.map((u) => u.email).sort());
    expect(await verifyPassword(DEMO_PASSWORD, users[0]!.passwordHash)).toBe(true);
    expect(summary).toEqual({
      users: 4,
      projects: 3,
      tasks: await prisma.task.count(),
    });
  });

  it('IT-SEED-02 : chaque projet a au moins un ADMIN ; les responsables sont membres du projet', async () => {
    const projects = await prisma.project.findMany({ include: { members: true, tasks: true } });
    for (const project of projects) {
      expect(project.members.some((m) => m.role === 'ADMIN')).toBe(true);
      const memberIds = new Set(project.members.map((m) => m.userId));
      for (const task of project.tasks) {
        if (task.assigneeId) expect(memberIds.has(task.assigneeId)).toBe(true);
      }
    }
  });

  it('IT-SEED-03 : les tâches personnelles ne sont assignées qu’à leur créateur', async () => {
    const personal = await prisma.task.findMany({ where: { projectId: null } });
    expect(personal.length).toBeGreaterThan(0);
    for (const task of personal) {
      expect([null, task.creatorId]).toContain(task.assigneeId);
    }
  });

  it('IT-SEED-04 : couvre tous les cas à montrer (statuts, priorités, retard, échéance proche, sans date)', async () => {
    const tasks = await prisma.task.findMany();
    const open = tasks.filter((t) => t.status !== 'DONE');

    expect(new Set(tasks.map((t) => t.status))).toEqual(new Set(['TODO', 'IN_PROGRESS', 'DONE']));
    expect(new Set(tasks.map((t) => t.priority))).toEqual(new Set(['LOW', 'NORMAL', 'HIGH']));
    expect(open.some((t) => t.dueDate && t.dueDate < d('2026-12-10'))).toBe(true); // en retard
    expect(
      open.some((t) => t.dueDate && t.dueDate >= d('2026-12-10') && t.dueDate <= d('2026-12-13')),
    ).toBe(true); // échéance proche
    expect(tasks.some((t) => t.dueDate === null)).toBe(true);
    expect(tasks.some((t) => t.status === 'DONE' && t.dueDate && t.dueDate < d('2026-12-10'))).toBe(
      true,
    ); // passée mais terminée
  });

  it('IT-SEED-05 : est rejouable (même résultat la deuxième fois)', async () => {
    const again = await seed(prisma, TODAY);
    expect(again).toEqual(summary);
    expect(await prisma.user.count()).toBe(4);
  });

  it('IT-SEED-06 : refuse de s’exécuter en production', async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await expect(seed(prisma, TODAY)).rejects.toThrow('Seed refusé en production');
    } finally {
      process.env.NODE_ENV = previous;
    }
    expect(await prisma.user.count()).toBe(4); // rien n'a été effacé
  });
});
