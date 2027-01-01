import type { ProjectDto } from '@taskflow/shared';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { makeTestApp } from '../helpers/app';
import { authCookieFor } from '../helpers/auth';
import { resetDatabase } from '../helpers/db';
import { addMember, createProject, createTask, createUser } from '../helpers/factories';

const app = makeTestApp();

/** Requêtes authentifiées en tant que `user`. */
async function as(user: { id: string }) {
  const cookie = await authCookieFor(user);
  return {
    get: (url: string) => request(app).get(url).set('Cookie', cookie),
    post: (url: string, body: object) => request(app).post(url).set('Cookie', cookie).send(body),
    patch: (url: string, body: object) => request(app).patch(url).set('Cookie', cookie).send(body),
    delete: (url: string) => request(app).delete(url).set('Cookie', cookie),
  };
}

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('IT-PROJ : authentification', () => {
  it('IT-PROJ-01 : toutes les routes projets exigent une session (401)', async () => {
    const responses = await Promise.all([
      request(app).get('/api/projects'),
      request(app).post('/api/projects').send({ name: 'x' }),
      request(app).get('/api/projects/abc'),
      request(app).patch('/api/projects/abc').send({ name: 'x' }),
      request(app).delete('/api/projects/abc'),
    ]);
    expect(responses.map((r) => r.status)).toEqual([401, 401, 401, 401, 401]);
  });
});

describe('IT-PROJ : création (POST /api/projects)', () => {
  it('IT-PROJ-02 : crée un projet minimal, son créateur devient ADMIN (201)', async () => {
    const alice = await createUser();
    const res = await (await as(alice)).post('/api/projects', { name: '  Refonte  ' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(String),
      name: 'Refonte',
      description: null,
      endDate: null,
      myRole: 'ADMIN',
      memberCount: 1,
      taskCounts: { TODO: 0, IN_PROGRESS: 0, DONE: 0 },
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(await prisma.projectMember.findMany()).toMatchObject([
      { projectId: res.body.id, userId: alice.id, role: 'ADMIN' },
    ]);
  });

  it('IT-PROJ-03 : conserve la description et la date de fin (AAAA-MM-JJ)', async () => {
    const api = await as(await createUser());
    const res = await api.post('/api/projects', {
      name: 'Site',
      description: ' Nouveau site ',
      endDate: '2027-02-28',
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ description: 'Nouveau site', endDate: '2027-02-28' });
  });

  it('IT-PROJ-04 : limites de longueur : 100 / 1000 caractères acceptés, un de plus refusé', async () => {
    const api = await as(await createUser());
    const ok = await api.post('/api/projects', {
      name: 'n'.repeat(100),
      description: 'd'.repeat(1000),
    });
    expect(ok.status).toBe(201);

    const ko = await api.post('/api/projects', {
      name: 'n'.repeat(101),
      description: 'd'.repeat(1001),
    });
    expect(ko.status).toBe(400);
    expect(ko.body.error.details.map((d: { field: string }) => d.field)).toEqual([
      'name',
      'description',
    ]);
  });

  it.each([
    ['nom absent', {}, 'name'],
    ['nom vide', { name: '   ' }, 'name'],
    ['date au mauvais format', { name: 'x', endDate: '03/01/2027' }, 'endDate'],
    ['date inexistante', { name: 'x', endDate: '2027-02-30' }, 'endDate'],
    ['champ inconnu', { name: 'x', createdById: 'autre' }, ''],
  ])('IT-PROJ-05 : corps invalide, %s → 400', async (_label, body, field) => {
    const res = await (await as(await createUser())).post('/api/projects', body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe(field);
    expect(await prisma.project.count()).toBe(0);
  });
});

describe('IT-PROJ : liste (GET /api/projects)', () => {
  it('IT-PROJ-06 : aucun projet → liste vide', async () => {
    await createProject(await createUser());
    const res = await (await as(await createUser())).get('/api/projects');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('IT-PROJ-07 : seulement mes projets, avec mon rôle, les membres et les compteurs', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const old = new Date('2026-01-01T00:00:00Z');
    const mine = await createProject(alice, { name: 'À moi', createdAt: old });
    const shared = await createProject(bob, { name: 'Partagé' });
    await addMember(shared, alice);
    const hidden = await createProject(bob, { name: 'Caché' });

    await createTask(alice, { projectId: mine.id, status: 'TODO' });
    await createTask(alice, { projectId: mine.id, status: 'TODO' });
    await createTask(alice, { projectId: mine.id, status: 'DONE' });
    await createTask(bob, { projectId: shared.id, status: 'IN_PROGRESS' });
    await createTask(bob, { projectId: hidden.id });
    await createTask(alice); // tâche personnelle : comptée nulle part

    const res = await (await as(alice)).get('/api/projects');
    expect(res.status).toBe(200);
    const projects = res.body as ProjectDto[];
    // Du plus récent au plus ancien
    expect(projects.map((p) => p.name)).toEqual(['Partagé', 'À moi']);
    expect(projects[0]).toMatchObject({
      myRole: 'MEMBER',
      memberCount: 2,
      taskCounts: { TODO: 0, IN_PROGRESS: 1, DONE: 0 },
    });
    expect(projects[1]).toMatchObject({
      myRole: 'ADMIN',
      memberCount: 1,
      taskCounts: { TODO: 2, IN_PROGRESS: 0, DONE: 1 },
    });
  });
});

describe('IT-PROJ : détail (GET /api/projects/:id)', () => {
  it('IT-PROJ-08 : un simple membre voit le détail et les membres, sans donnée sensible', async () => {
    const [alice, bob] = await Promise.all([
      createUser({ name: 'Alice' }),
      createUser({ name: 'Bob' }),
    ]);
    const project = await createProject(alice, { endDate: new Date('2027-01-03T00:00:00Z') });
    await addMember(project, bob);
    await createTask(alice, { projectId: project.id });

    const res = await (await as(bob)).get(`/api/projects/${project.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: project.id,
      endDate: '2027-01-03',
      myRole: 'MEMBER',
      memberCount: 2,
      taskCounts: { TODO: 1, IN_PROGRESS: 0, DONE: 0 },
    });
    expect(res.body.members).toEqual([
      {
        userId: alice.id,
        name: 'Alice',
        email: alice.email,
        role: 'ADMIN',
        joinedAt: expect.any(String),
      },
      {
        userId: bob.id,
        name: 'Bob',
        email: bob.email,
        role: 'MEMBER',
        joinedAt: expect.any(String),
      },
    ]);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('IT-PROJ-09 : projet inexistant ou non membre → même 404', async () => {
    const [alice, mallory] = await Promise.all([createUser(), createUser()]);
    const project = await createProject(alice);
    const api = await as(mallory);

    const hidden = await api.get(`/api/projects/${project.id}`);
    const missing = await api.get('/api/projects/inexistant');
    expect(hidden.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(hidden.body).toEqual(missing.body);
  });
});

describe('IT-PROJ : modification (PATCH /api/projects/:id)', () => {
  it('IT-PROJ-10 : un ADMIN modifie un seul champ, les autres sont conservés', async () => {
    const alice = await createUser();
    const project = await createProject(alice, { name: 'Avant', description: 'Texte' });
    await createTask(alice, { projectId: project.id, status: 'DONE' });

    const res = await (await as(alice)).patch(`/api/projects/${project.id}`, { name: 'Après' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      name: 'Après',
      description: 'Texte',
      myRole: 'ADMIN',
      taskCounts: { DONE: 1 },
    });
    expect(res.body).not.toHaveProperty('members');
  });

  it('IT-PROJ-11 : description vide et endDate null effacent les valeurs', async () => {
    const alice = await createUser();
    const project = await createProject(alice, { description: 'Texte', endDate: new Date() });
    const res = await (
      await as(alice)
    ).patch(`/api/projects/${project.id}`, { description: '', endDate: null });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ description: null, endDate: null });
  });

  it('IT-PROJ-12 : corps vide ou champ interdit → 400', async () => {
    const alice = await createUser();
    const project = await createProject(alice);
    const api = await as(alice);
    expect((await api.patch(`/api/projects/${project.id}`, {})).status).toBe(400);
    expect((await api.patch(`/api/projects/${project.id}`, { createdById: 'x' })).status).toBe(400);
  });

  it('IT-PROJ-13 : simple membre → 403, non membre → 404, projet inchangé', async () => {
    const [alice, bob, mallory] = await Promise.all([createUser(), createUser(), createUser()]);
    const project = await createProject(alice, { name: 'Intact' });
    await addMember(project, bob);

    const asBob = await (await as(bob)).patch(`/api/projects/${project.id}`, { name: 'Pirate' });
    expect(asBob.status).toBe(403);
    expect(asBob.body.error.code).toBe('FORBIDDEN');
    const asMallory = await (
      await as(mallory)
    ).patch(`/api/projects/${project.id}`, { name: 'Pirate' });
    expect(asMallory.status).toBe(404);
    expect((await prisma.project.findUniqueOrThrow({ where: { id: project.id } })).name).toBe(
      'Intact',
    );
  });
});

describe('IT-PROJ : suppression (DELETE /api/projects/:id)', () => {
  it('IT-PROJ-14 : un ADMIN supprime le projet, ses tâches et ses membres, rien d’autre (204)', async () => {
    const alice = await createUser();
    const [project, other] = [await createProject(alice), await createProject(alice)];
    await createTask(alice, { projectId: project.id });
    const kept = await createTask(alice, { projectId: other.id });
    const personal = await createTask(alice);
    const api = await as(alice);

    const res = await api.delete(`/api/projects/${project.id}`);
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect((await api.get(`/api/projects/${project.id}`)).status).toBe(404);
    const tasks = await prisma.task.findMany({ select: { id: true } });
    expect(tasks.map((t) => t.id).sort()).toEqual([kept.id, personal.id].sort());
    expect(await prisma.projectMember.count()).toBe(1);
  });

  it('IT-PROJ-15 : simple membre → 403, non membre → 404, projet conservé', async () => {
    const [alice, bob, mallory] = await Promise.all([createUser(), createUser(), createUser()]);
    const project = await createProject(alice);
    await addMember(project, bob);

    expect((await (await as(bob)).delete(`/api/projects/${project.id}`)).status).toBe(403);
    expect((await (await as(mallory)).delete(`/api/projects/${project.id}`)).status).toBe(404);
    expect(await prisma.project.count()).toBe(1);
  });

  it('IT-PROJ-16 : deux suppressions simultanées → un 204 et un 404, jamais de 500', async () => {
    const alice = await createUser();
    const project = await createProject(alice);
    const api = await as(alice);
    const results = await Promise.all([
      api.delete(`/api/projects/${project.id}`),
      api.delete(`/api/projects/${project.id}`),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 404]);
  });
});
