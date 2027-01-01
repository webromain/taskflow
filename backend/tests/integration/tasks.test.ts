import type { TaskDto } from '@taskflow/shared';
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

/** Requêtes authentifiées en tant que `user`. */
async function as(user: User) {
  const cookie = await authCookieFor(user);
  return {
    get: (url: string) => request(app).get(url).set('Cookie', cookie),
    post: (url: string, body: object) => request(app).post(url).set('Cookie', cookie).send(body),
    patch: (url: string, body: object) => request(app).patch(url).set('Cookie', cookie).send(body),
    delete: (url: string) => request(app).delete(url).set('Cookie', cookie),
  };
}

const titles = (body: { items: TaskDto[] }) => body.items.map((t) => t.title);

/** Date fixe et croissante : rend les tris par date déterministes. */
const at = (n: number) => new Date(Date.UTC(2026, 0, 1, 0, n));

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('IT-TASK : authentification', () => {
  it('IT-TASK-01 : toutes les routes /api/tasks exigent une session (401)', async () => {
    const responses = await Promise.all([
      request(app).get('/api/tasks'),
      request(app).post('/api/tasks').send({ title: 'x' }),
      request(app).get('/api/tasks/abc'),
      request(app).patch('/api/tasks/abc').send({ title: 'x' }),
      request(app).delete('/api/tasks/abc'),
    ]);
    expect(responses.map((r) => r.status)).toEqual([401, 401, 401, 401, 401]);
  });
});

describe('IT-TASK : création (POST /api/tasks)', () => {
  it('IT-TASK-02 : crée une tâche personnelle avec les valeurs par défaut (201)', async () => {
    const alice = await createUser({ name: 'Alice' });
    const res = await (await as(alice)).post('/api/tasks', { title: '  Écrire le rapport  ' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: 'Écrire le rapport',
      description: null,
      priority: 'NORMAL',
      status: 'TODO',
      dueDate: null,
      isOverdue: false,
      isDueSoon: false,
      project: null,
      assignee: null,
      creator: { id: alice.id, name: 'Alice', email: alice.email },
    });
    expect(await prisma.task.count()).toBe(1);
  });

  it('IT-TASK-03 : crée une tâche de projet complète, assignée à un membre', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const project = await createProject(alice, { name: 'Refonte' });
    await addMember(project, bob);

    const res = await (
      await as(alice)
    ).post('/api/tasks', {
      title: 'Maquettes',
      description: 'Écrans mobiles',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      dueDate: daysFromToday(2),
      projectId: project.id,
      assigneeId: bob.id,
    });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      dueDate: daysFromToday(2),
      isDueSoon: true,
      project: { id: project.id, name: 'Refonte' },
      assignee: { id: bob.id },
    });
  });

  it('IT-TASK-04 : titre manquant ou trop long → 400 VALIDATION_ERROR avec le champ en cause', async () => {
    const alice = await createUser();
    const api = await as(alice);

    const missing = await api.post('/api/tasks', { title: '   ' });
    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('VALIDATION_ERROR');
    expect(missing.body.error.details).toContainEqual({
      field: 'title',
      message: 'Le titre est obligatoire',
    });

    const tooLong = await api.post('/api/tasks', { title: 'x'.repeat(121) });
    expect(tooLong.status).toBe(400);
    expect(await prisma.task.count()).toBe(0);
  });

  it('IT-TASK-05 : champs inconnus (creatorId) et valeurs invalides refusés (400)', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const api = await as(alice);

    expect((await api.post('/api/tasks', { title: 'x', creatorId: bob.id })).status).toBe(400);
    expect((await api.post('/api/tasks', { title: 'x', status: 'FINI' })).status).toBe(400);
    expect((await api.post('/api/tasks', { title: 'x', dueDate: '31/12/2026' })).status).toBe(400);
    expect(await prisma.task.count()).toBe(0);
  });

  it('IT-TASK-06 : projet dont on n’est pas membre → 403', async () => {
    const [alice, mallory] = await Promise.all([createUser(), createUser()]);
    const project = await createProject(alice);

    const res = await (
      await as(mallory)
    ).post('/api/tasks', { title: 'Intrusion', projectId: project.id });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('IT-TASK-07 : responsable non membre du projet → 400 BAD_REQUEST', async () => {
    const [alice, outsider] = await Promise.all([createUser(), createUser()]);
    const project = await createProject(alice);

    const res = await (
      await as(alice)
    ).post('/api/tasks', {
      title: 'x',
      projectId: project.id,
      assigneeId: outsider.id,
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'BAD_REQUEST',
      message: 'Le responsable doit être membre du projet',
    });
  });

  it('IT-TASK-08 : tâche personnelle assignée à quelqu’un d’autre → 400 ; à soi-même → 201', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const api = await as(alice);

    expect((await api.post('/api/tasks', { title: 'x', assigneeId: bob.id })).status).toBe(400);
    expect((await api.post('/api/tasks', { title: 'x', assigneeId: alice.id })).status).toBe(201);
  });
});

describe('IT-TASK : détail (GET /api/tasks/:id)', () => {
  it('IT-TASK-09 : visible par le créateur, le responsable et les membres du projet', async () => {
    const [alice, bob, carol] = await Promise.all([createUser(), createUser(), createUser()]);
    const project = await createProject(alice);
    await addMember(project, bob);
    await addMember(project, carol);
    const task = await createTask(alice, { projectId: project.id, assigneeId: bob.id });

    for (const user of [alice, bob, carol]) {
      const res = await (await as(user)).get(`/api/tasks/${task.id}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(task.id);
    }
  });

  it('IT-TASK-10 : tâche invisible ou inexistante → 404 identique (pas de fuite d’existence)', async () => {
    const [alice, mallory] = await Promise.all([createUser(), createUser()]);
    const task = await createTask(alice);
    const api = await as(mallory);

    const hidden = await api.get(`/api/tasks/${task.id}`);
    const missing = await api.get('/api/tasks/inexistant');
    expect(hidden.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(hidden.body).toEqual(missing.body);
  });
});

describe('IT-TASK : modification (PATCH /api/tasks/:id)', () => {
  it('IT-TASK-11 : le responsable change le statut ; updatedAt est mis à jour', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const project = await createProject(alice);
    await addMember(project, bob);
    const task = await createTask(alice, {
      projectId: project.id,
      assigneeId: bob.id,
      updatedAt: at(0),
    });

    const res = await (await as(bob)).patch(`/api/tasks/${task.id}`, { status: 'DONE' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('DONE');
    expect(new Date(res.body.updatedAt).getTime()).toBeGreaterThan(task.updatedAt.getTime());
  });

  it('IT-TASK-12 : un simple membre → 403 ; un ADMIN → 200 ; un étranger → 404', async () => {
    const [alice, bob, carol, mallory] = await Promise.all([
      createUser(),
      createUser(),
      createUser(),
      createUser(),
    ]);
    const project = await createProject(bob); // bob ADMIN
    await addMember(project, alice);
    await addMember(project, carol);
    const task = await createTask(alice, { projectId: project.id });

    expect(
      (await (await as(carol)).patch(`/api/tasks/${task.id}`, { title: 'Carol' })).status,
    ).toBe(403);
    expect(
      (await (await as(mallory)).patch(`/api/tasks/${task.id}`, { title: 'Mallory' })).status,
    ).toBe(404);
    const admin = await (await as(bob)).patch(`/api/tasks/${task.id}`, { title: 'Bob admin' });
    expect(admin.status).toBe(200);
    expect(admin.body.title).toBe('Bob admin');
  });

  it('IT-TASK-13 : corps vide → 400 ; description "" et dueDate null effacent les valeurs', async () => {
    const alice = await createUser();
    const task = await createTask(alice, { description: 'ancienne', dueDate: daysFromToday(-1) });
    const api = await as(alice);

    const empty = await api.patch(`/api/tasks/${task.id}`, {});
    expect(empty.status).toBe(400);
    expect(empty.body.error.details[0].message).toBe('Au moins un champ doit être modifié');

    const res = await api.patch(`/api/tasks/${task.id}`, { description: '', dueDate: null });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ description: null, dueDate: null, isOverdue: false });
  });

  it('IT-TASK-14 : réassigner à un non-membre → 400 ; déplacer vers un projet étranger → 403', async () => {
    const [alice, bob, outsider] = await Promise.all([createUser(), createUser(), createUser()]);
    const project = await createProject(alice);
    const foreign = await createProject(bob);
    const task = await createTask(alice, { projectId: project.id });
    const api = await as(alice);

    expect((await api.patch(`/api/tasks/${task.id}`, { assigneeId: outsider.id })).status).toBe(
      400,
    );
    expect((await api.patch(`/api/tasks/${task.id}`, { projectId: foreign.id })).status).toBe(403);
    const unchanged = await prisma.task.findUniqueOrThrow({ where: { id: task.id } });
    expect(unchanged).toMatchObject({ projectId: project.id, assigneeId: null });
  });
});

describe('IT-TASK : suppression (DELETE /api/tasks/:id)', () => {
  it('IT-TASK-15 : le créateur supprime (204), la tâche n’existe plus (404)', async () => {
    const alice = await createUser();
    const task = await createTask(alice);
    const api = await as(alice);

    expect((await api.delete(`/api/tasks/${task.id}`)).status).toBe(204);
    expect((await api.get(`/api/tasks/${task.id}`)).status).toBe(404);
  });

  it('IT-TASK-16 : le responsable ne peut pas supprimer (403), l’ADMIN si (204), un étranger reçoit 404', async () => {
    const [alice, bob, carol, mallory] = await Promise.all([
      createUser(),
      createUser(),
      createUser(),
      createUser(),
    ]);
    const project = await createProject(carol); // carol ADMIN
    await addMember(project, alice);
    await addMember(project, bob);
    const task = await createTask(alice, { projectId: project.id, assigneeId: bob.id });

    expect((await (await as(bob)).delete(`/api/tasks/${task.id}`)).status).toBe(403);
    expect((await (await as(mallory)).delete(`/api/tasks/${task.id}`)).status).toBe(404);
    expect((await (await as(carol)).delete(`/api/tasks/${task.id}`)).status).toBe(204);
    expect(await prisma.task.count()).toBe(0);
  });
});

describe('IT-TASK : liste, filtres, tri, pagination (GET /api/tasks)', () => {
  it('IT-TASK-17 : ne renvoie que les tâches visibles, triées par défaut par dernière modification', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    await createTask(alice, { title: 'A1', updatedAt: at(1) });
    await createTask(alice, { title: 'A2', updatedAt: at(2) });
    await createTask(bob, { title: 'B1', updatedAt: at(3) });

    const res = await (await as(alice)).get('/api/tasks');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 2, page: 1, pageSize: 20 });
    expect(titles(res.body)).toEqual(['A2', 'A1']);
  });

  it('IT-TASK-18 : filtres combinés en ET (statut + priorité + projet + recherche)', async () => {
    const alice = await createUser();
    const project = await createProject(alice);
    await createTask(alice, {
      title: 'Rapport final',
      status: 'TODO',
      priority: 'HIGH',
      projectId: project.id,
    });
    await createTask(alice, {
      title: 'Rapport brouillon',
      status: 'DONE',
      priority: 'HIGH',
      projectId: project.id,
    });
    await createTask(alice, { title: 'Rapport perso', status: 'TODO', priority: 'HIGH' });
    await createTask(alice, {
      title: 'Réunion',
      status: 'TODO',
      priority: 'HIGH',
      projectId: project.id,
    });
    await createTask(alice, {
      title: 'RAPPORT bas',
      status: 'TODO',
      priority: 'LOW',
      projectId: project.id,
    });

    const res = await (
      await as(alice)
    ).get(`/api/tasks?status=TODO&priority=HIGH&projectId=${project.id}&q=rapport`);
    expect(titles(res.body)).toEqual(['Rapport final']);
    expect(res.body.total).toBe(1);
  });

  it('IT-TASK-19 : recherche insensible à la casse ; aucun résultat → liste vide', async () => {
    const alice = await createUser();
    await createTask(alice, { title: 'Préparer la DÉMO' });
    const api = await as(alice);

    expect(titles((await api.get('/api/tasks?q=démo')).body)).toEqual(['Préparer la DÉMO']);
    const none = await api.get('/api/tasks?q=introuvable');
    expect(none.status).toBe(200);
    expect(none.body).toMatchObject({ items: [], total: 0 });
  });

  it('IT-TASK-20 : assigneeId=me / none / id', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const project = await createProject(alice);
    await addMember(project, bob);
    await createTask(alice, { title: 'Pour moi', projectId: project.id, assigneeId: alice.id });
    await createTask(alice, { title: 'Pour Bob', projectId: project.id, assigneeId: bob.id });
    await createTask(alice, { title: 'Personne', projectId: project.id });
    const api = await as(alice);

    expect(titles((await api.get('/api/tasks?assigneeId=me')).body)).toEqual(['Pour moi']);
    expect(titles((await api.get('/api/tasks?assigneeId=none')).body)).toEqual(['Personne']);
    expect(titles((await api.get(`/api/tasks?assigneeId=${bob.id}`)).body)).toEqual(['Pour Bob']);
  });

  it('IT-TASK-21 : overdue=true / false et indicateurs isOverdue / isDueSoon', async () => {
    const alice = await createUser();
    await createTask(alice, { title: 'En retard', dueDate: daysFromToday(-2), createdAt: at(1) });
    await createTask(alice, {
      title: 'Retard terminé',
      dueDate: daysFromToday(-2),
      status: 'DONE',
      createdAt: at(2),
    });
    await createTask(alice, { title: 'Bientôt', dueDate: daysFromToday(1), createdAt: at(3) });
    await createTask(alice, { title: 'Sans date', createdAt: at(4) });
    const api = await as(alice);

    const overdue = await api.get('/api/tasks?overdue=true');
    expect(titles(overdue.body)).toEqual(['En retard']);
    expect(overdue.body.items[0]).toMatchObject({ isOverdue: true, isDueSoon: false });

    const notOverdue = await api.get('/api/tasks?overdue=false&sort=createdAt');
    expect(titles(notOverdue.body)).toEqual(['Retard terminé', 'Bientôt', 'Sans date']);
    expect(notOverdue.body.items[1]).toMatchObject({ isOverdue: false, isDueSoon: true });
  });

  it('IT-TASK-22 : bornes d’échéance incluses ; dueFrom > dueTo → 400', async () => {
    const alice = await createUser();
    await createTask(alice, { title: 'Avant', dueDate: '2027-01-09' });
    await createTask(alice, { title: 'Début', dueDate: '2027-01-10' });
    await createTask(alice, { title: 'Fin', dueDate: '2027-01-20' });
    await createTask(alice, { title: 'Après', dueDate: '2027-01-21' });
    const api = await as(alice);

    const res = await api.get('/api/tasks?dueFrom=2027-01-10&dueTo=2027-01-20&sort=dueDate');
    expect(titles(res.body)).toEqual(['Début', 'Fin']);

    const invalid = await api.get('/api/tasks?dueFrom=2027-01-20&dueTo=2027-01-10');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details).toContainEqual({
      field: 'dueTo',
      message: 'La date de début doit être antérieure ou égale à la date de fin',
    });
  });

  it('IT-TASK-23 : tri par priorité et par échéance (sans échéance en dernier)', async () => {
    const alice = await createUser();
    await createTask(alice, { title: 'Normale', priority: 'NORMAL', dueDate: '2027-01-15' });
    await createTask(alice, { title: 'Haute', priority: 'HIGH' });
    await createTask(alice, { title: 'Basse', priority: 'LOW', dueDate: '2027-01-05' });
    const api = await as(alice);

    expect(titles((await api.get('/api/tasks?sort=-priority')).body)).toEqual([
      'Haute',
      'Normale',
      'Basse',
    ]);
    expect(titles((await api.get('/api/tasks?sort=dueDate')).body)).toEqual([
      'Basse',
      'Normale',
      'Haute',
    ]);
    expect(titles((await api.get('/api/tasks?sort=-dueDate')).body)).toEqual([
      'Normale',
      'Basse',
      'Haute',
    ]);
  });

  it('IT-TASK-24 : pagination : total constant, pages sans doublon', async () => {
    const alice = await createUser();
    for (let i = 1; i <= 5; i++) await createTask(alice, { title: `T${i}`, createdAt: at(i) });
    const api = await as(alice);

    const p1 = await api.get('/api/tasks?sort=createdAt&pageSize=2&page=1');
    const p3 = await api.get('/api/tasks?sort=createdAt&pageSize=2&page=3');
    const p4 = await api.get('/api/tasks?sort=createdAt&pageSize=2&page=4');
    expect(p1.body).toMatchObject({ total: 5, page: 1, pageSize: 2 });
    expect(titles(p1.body)).toEqual(['T1', 'T2']);
    expect(titles(p3.body)).toEqual(['T5']);
    expect(p4.body).toMatchObject({ items: [], total: 5 });
  });

  it('IT-TASK-25 : un filtre sur un projet inaccessible renvoie une liste vide', async () => {
    const [alice, mallory] = await Promise.all([createUser(), createUser()]);
    const project = await createProject(alice);
    await createTask(alice, { projectId: project.id });

    const res = await (await as(mallory)).get(`/api/tasks?projectId=${project.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], total: 0 });
  });

  it('IT-TASK-26 : paramètres invalides → 400 (statut, tri, pageSize, overdue)', async () => {
    const alice = await createUser();
    const api = await as(alice);
    const statuses = await Promise.all(
      [
        'status=FINI',
        'sort=title',
        'pageSize=500',
        'page=0',
        'overdue=oui',
        `q=${'x'.repeat(101)}`,
      ].map(async (qs) => (await api.get(`/api/tasks?${qs}`)).status),
    );
    expect(statuses).toEqual([400, 400, 400, 400, 400, 400]);
  });
});

describe('IT-TASK : droits renvoyés, recherche littérale, accès simultanés', () => {
  it('IT-TASK-27 : canEdit / canDelete reflètent les droits de l’utilisateur connecté', async () => {
    const [alice, bob, chloe] = await Promise.all([createUser(), createUser(), createUser()]);
    const project = await createProject(alice); // alice ADMIN
    await Promise.all([addMember(project, bob), addMember(project, chloe)]);
    await createTask(chloe, { title: 'De Chloé', projectId: project.id });
    await createTask(chloe, { title: 'Pour Bob', projectId: project.id, assigneeId: bob.id });

    const rights = async (user: User) =>
      Object.fromEntries(
        (
          (await (await as(user)).get('/api/tasks?sort=createdAt')).body as { items: TaskDto[] }
        ).items.map((t) => [t.title, { canEdit: t.canEdit, canDelete: t.canDelete }]),
      );

    // Admin : tout ; créatrice : tout ; responsable : modifier seulement ; simple membre : rien
    expect(await rights(alice)).toEqual({
      'De Chloé': { canEdit: true, canDelete: true },
      'Pour Bob': { canEdit: true, canDelete: true },
    });
    expect(await rights(bob)).toEqual({
      'De Chloé': { canEdit: false, canDelete: false },
      'Pour Bob': { canEdit: true, canDelete: false },
    });
    expect(await rights(chloe)).toEqual({
      'De Chloé': { canEdit: true, canDelete: true },
      'Pour Bob': { canEdit: true, canDelete: true },
    });
  });

  it('IT-TASK-28 : les droits sont aussi renvoyés par POST, GET /:id, PATCH et le tableau de bord', async () => {
    const alice = await createUser();
    const api = await as(alice);
    const created = await api.post('/api/tasks', { title: 'X', dueDate: daysFromToday(-1) });
    expect(created.body).toMatchObject({ canEdit: true, canDelete: true });
    const id = (created.body as TaskDto).id;

    expect((await api.get(`/api/tasks/${id}`)).body).toMatchObject({
      canEdit: true,
      canDelete: true,
    });
    expect((await api.patch(`/api/tasks/${id}`, { title: 'Y' })).body).toMatchObject({
      canEdit: true,
      canDelete: true,
    });
    const dashboard = await api.get('/api/dashboard');
    expect(dashboard.body.overdue[0]).toMatchObject({ title: 'Y', canEdit: true, canDelete: true });
  });

  it('IT-TASK-29 : rechercher « % » ou « _ » ne renvoie que les titres qui les contiennent (AN-06)', async () => {
    const alice = await createUser();
    await Promise.all([
      createTask(alice, { title: 'Remise de 10 %' }),
      createTask(alice, { title: 'fichier_final' }),
      createTask(alice, { title: 'Sans joker' }),
    ]);
    const api = await as(alice);

    expect(titles((await api.get('/api/tasks?q=%25')).body)).toEqual(['Remise de 10 %']);
    expect(titles((await api.get('/api/tasks?q=_')).body)).toEqual(['fichier_final']);
  });

  it('IT-TASK-30 : assigner un membre pendant son retrait ne laisse jamais un non-membre responsable (AN-07)', async () => {
    const alice = await createUser();
    const project = await createProject(alice);
    const api = await as(alice);

    for (let i = 0; i < 8; i++) {
      const bob = await createUser();
      await addMember(project, bob);
      // Les deux requêtes partent en même temps : l'une ou l'autre peut passer la première.
      const [assign] = await Promise.all([
        api.post('/api/tasks', { title: `Course ${i}`, projectId: project.id, assigneeId: bob.id }),
        api.delete(`/api/projects/${project.id}/members/${bob.id}`),
      ]);
      expect([201, 400]).toContain(assign.status);
    }

    const orphans = await prisma.task.count({
      where: {
        projectId: project.id,
        assigneeId: { not: null },
        assignee: { memberships: { none: { projectId: project.id } } },
      },
    });
    expect(orphans).toBe(0);
  });
});
