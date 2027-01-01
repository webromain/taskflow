import type { DashboardDto, TaskDto } from '@taskflow/shared';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { makeTestApp } from '../helpers/app';
import { authCookieFor } from '../helpers/auth';
import { resetDatabase } from '../helpers/db';
import {
  addMember,
  createProject,
  createTask,
  createUser,
  daysFromToday,
} from '../helpers/factories';

const app = makeTestApp();

type User = Awaited<ReturnType<typeof createUser>>;

async function getAs(user: User, url: string) {
  return request(app)
    .get(url)
    .set('Cookie', await authCookieFor(user));
}

/** Tableau de bord vu par `user` (la requête doit réussir). */
async function dashboardOf(user: User): Promise<DashboardDto> {
  const res = await getAs(user, '/api/dashboard');
  expect(res.status).toBe(200);
  return res.body as DashboardDto;
}

const titles = (tasks: TaskDto[]) => tasks.map((t) => t.title);

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('IT-DASH : accès (GET /api/dashboard)', () => {
  it('IT-DASH-01 : sans session → 401 UNAUTHORIZED', async () => {
    const res = await request(app).get('/api/dashboard');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('IT-DASH : compteurs par statut', () => {
  it('IT-DASH-02 : aucune tâche → les trois compteurs à 0 et des listes vides', async () => {
    const alice = await createUser();

    expect(await dashboardOf(alice)).toEqual({
      counts: { TODO: 0, IN_PROGRESS: 0, DONE: 0 },
      overdue: [],
      dueSoon: [],
    });
  });

  it('IT-DASH-03 : compte exactement les tâches de chaque statut', async () => {
    const alice = await createUser();
    for (const status of ['TODO', 'TODO', 'TODO', 'IN_PROGRESS', 'IN_PROGRESS', 'DONE'] as const) {
      await createTask(alice, { status });
    }

    expect((await dashboardOf(alice)).counts).toEqual({ TODO: 3, IN_PROGRESS: 2, DONE: 1 });
  });

  it('IT-DASH-04 : un statut sans tâche vaut 0 (la clé reste présente)', async () => {
    const alice = await createUser();
    await createTask(alice, { status: 'IN_PROGRESS' });

    expect((await dashboardOf(alice)).counts).toEqual({ TODO: 0, IN_PROGRESS: 1, DONE: 0 });
  });

  it('IT-DASH-05 : les compteurs suivent la création, le changement de statut et la suppression', async () => {
    const alice = await createUser();
    const cookie = await authCookieFor(alice);
    const created = await request(app)
      .post('/api/tasks')
      .set('Cookie', cookie)
      .send({ title: 'Nouvelle', dueDate: daysFromToday(0) });
    const url = `/api/tasks/${created.body.id}`;

    const afterCreate = await dashboardOf(alice);
    expect(afterCreate.counts).toEqual({ TODO: 1, IN_PROGRESS: 0, DONE: 0 });
    expect(titles(afterCreate.dueSoon)).toEqual(['Nouvelle']);

    await request(app).patch(url).set('Cookie', cookie).send({ status: 'DONE' });
    const afterDone = await dashboardOf(alice);
    expect(afterDone.counts).toEqual({ TODO: 0, IN_PROGRESS: 0, DONE: 1 });
    expect(afterDone.dueSoon).toEqual([]);

    await request(app).delete(url).set('Cookie', cookie);
    expect((await dashboardOf(alice)).counts).toEqual({ TODO: 0, IN_PROGRESS: 0, DONE: 0 });
  });
});

describe('IT-DASH : périmètre (même visibilité que GET /api/tasks)', () => {
  it('IT-DASH-06 : les tâches d’autrui n’apparaissent ni dans les compteurs ni dans les listes', async () => {
    const [alice, mallory] = await Promise.all([createUser(), createUser()]);
    const project = await createProject(alice);
    await createTask(alice, { dueDate: daysFromToday(-1) });
    await createTask(alice, { dueDate: daysFromToday(1), projectId: project.id });
    await createTask(alice, { status: 'DONE' });

    expect(await dashboardOf(mallory)).toEqual({
      counts: { TODO: 0, IN_PROGRESS: 0, DONE: 0 },
      overdue: [],
      dueSoon: [],
    });
  });

  it('IT-DASH-07 : un membre voit les tâches de son projet, avec le nom du projet', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const project = await createProject(alice, { name: 'Site vitrine' });
    await addMember(project, bob);
    await createTask(alice, {
      title: 'Maquette',
      projectId: project.id,
      dueDate: daysFromToday(-2),
    });
    await createTask(alice, { title: 'Perso Alice', dueDate: daysFromToday(-2) });

    const dashboard = await dashboardOf(bob);
    expect(dashboard.counts).toEqual({ TODO: 1, IN_PROGRESS: 0, DONE: 0 });
    expect(titles(dashboard.overdue)).toEqual(['Maquette']);
    expect(dashboard.overdue[0]!.project).toEqual({ id: project.id, name: 'Site vitrine' });
  });

  it('IT-DASH-08 : une tâche assignée est visible par son responsable', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    await createTask(alice, {
      title: 'Pour Bob',
      status: 'IN_PROGRESS',
      assigneeId: bob.id,
      dueDate: daysFromToday(1),
    });

    const dashboard = await dashboardOf(bob);
    expect(dashboard.counts).toEqual({ TODO: 0, IN_PROGRESS: 1, DONE: 0 });
    expect(titles(dashboard.dueSoon)).toEqual(['Pour Bob']);
  });

  it('IT-DASH-09 : créateur, responsable et membre à la fois → la tâche n’est comptée qu’une fois', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const project = await createProject(alice);
    await addMember(project, bob);
    await createTask(alice, {
      projectId: project.id,
      assigneeId: alice.id,
      dueDate: daysFromToday(-1),
    });

    const dashboard = await dashboardOf(alice);
    expect(dashboard.counts.TODO).toBe(1);
    expect(dashboard.overdue).toHaveLength(1);
  });
});

describe('IT-DASH : échéances', () => {
  it('IT-DASH-10 : limites de dates (hier, aujourd’hui, J+3, J+4, sans échéance)', async () => {
    const alice = await createUser();
    await createTask(alice, { title: 'Hier', dueDate: daysFromToday(-1) });
    await createTask(alice, { title: 'Aujourd’hui', dueDate: daysFromToday(0) });
    await createTask(alice, { title: 'J+3', dueDate: daysFromToday(3) });
    await createTask(alice, { title: 'J+4', dueDate: daysFromToday(4) });
    await createTask(alice, { title: 'Sans échéance' });

    const dashboard = await dashboardOf(alice);
    expect(titles(dashboard.overdue)).toEqual(['Hier']);
    expect(titles(dashboard.dueSoon)).toEqual(['Aujourd’hui', 'J+3']);
    expect(dashboard.counts.TODO).toBe(5);
    expect(dashboard.overdue[0]).toMatchObject({ isOverdue: true, isDueSoon: false });
    expect(dashboard.dueSoon.every((t) => t.isDueSoon && !t.isOverdue)).toBe(true);
  });

  it('IT-DASH-11 : une tâche terminée est comptée mais jamais en retard ni à échéance proche', async () => {
    const alice = await createUser();
    await createTask(alice, { status: 'DONE', dueDate: daysFromToday(-1) });
    await createTask(alice, { status: 'DONE', dueDate: daysFromToday(1) });

    expect(await dashboardOf(alice)).toEqual({
      counts: { TODO: 0, IN_PROGRESS: 0, DONE: 2 },
      overdue: [],
      dueSoon: [],
    });
  });

  it('IT-DASH-12 : les deux listes sont triées par échéance croissante', async () => {
    const alice = await createUser();
    for (const days of [-2, 3, -30, 0, -7, 1]) {
      await createTask(alice, { title: `J${days}`, dueDate: daysFromToday(days) });
    }

    const dashboard = await dashboardOf(alice);
    expect(titles(dashboard.overdue)).toEqual(['J-30', 'J-7', 'J-2']);
    expect(titles(dashboard.dueSoon)).toEqual(['J0', 'J1', 'J3']);
  });

  it('IT-DASH-13 : à échéance identique, l’ordre reste stable (par id)', async () => {
    const alice = await createUser();
    for (const id of ['c', 'a', 'd', 'b']) {
      await createTask(alice, { id, dueDate: daysFromToday(-1) });
    }

    expect((await dashboardOf(alice)).overdue.map((t) => t.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('IT-DASH : cohérence avec GET /api/tasks', () => {
  it('IT-DASH-14 : compteurs et listes identiques à ceux de la liste filtrée', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const shared = await createProject(bob);
    await addMember(shared, alice);
    const foreign = await createProject(bob);
    const statuses = ['TODO', 'IN_PROGRESS', 'DONE'] as const;
    for (const status of statuses) {
      for (const days of [-5, -1, 0, 3, 4]) {
        const dueDate = daysFromToday(days);
        await createTask(alice, { status, dueDate });
        await createTask(bob, { status, dueDate, projectId: shared.id });
        await createTask(bob, { status, dueDate, projectId: foreign.id });
      }
    }

    const dashboard = await dashboardOf(alice);
    for (const status of statuses) {
      const list = await getAs(alice, `/api/tasks?status=${status}`);
      expect(dashboard.counts[status]).toBe(list.body.total);
    }

    const overdue = await getAs(alice, '/api/tasks?overdue=true&sort=dueDate&pageSize=100');
    expect(dashboard.overdue).toHaveLength(8);
    expect(dashboard.overdue).toEqual(overdue.body.items);

    const soon = await getAs(
      alice,
      `/api/tasks?dueFrom=${daysFromToday(0)}&dueTo=${daysFromToday(3)}&sort=dueDate&pageSize=100`,
    );
    expect(dashboard.dueSoon).toHaveLength(8);
    expect(dashboard.dueSoon).toEqual(
      (soon.body.items as TaskDto[]).filter((t) => t.status !== 'DONE'),
    );
  });
});
