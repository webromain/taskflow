import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { buildOpenApiDocument } from '../../src/modules/docs/openapi';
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
import { expectDocumented } from '../helpers/openapi';

type Call = [route: string, status: number, params?: Record<string, string>, body?: object];

const app = makeTestApp();

/** Appelle chaque route et compare la réponse réelle (statut et corps) à la spécification. */
async function check(cookie: string, calls: Call[]) {
  for (const [route, status, params = {}, body] of calls) {
    const [method, path] = route.split(' ') as [string, string];
    const url = path.replace(/\{(\w+)\}/g, (_match, name: string) => params[name]!);
    const query = params.query ?? '';
    const verb = method.toLowerCase() as 'get' | 'post' | 'patch' | 'delete';

    const res = await request(app)[verb](`/api${url}${query}`).set('Cookie', cookie).send(body);

    expect(res.status, `${route} ${JSON.stringify(res.body)}`).toBe(status);
    expectDocumented(route, res);
  }
}

describe('IT-DOC : les réponses réelles respectent la spécification OpenAPI', () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it('IT-DOC-01 : réponse de succès de chacune des routes', async () => {
    const [alice, bob, chloe] = await Promise.all([createUser(), createUser(), createUser()]);
    const project = await createProject(alice, { description: 'Démo', endDate: new Date() });
    await addMember(project, bob);
    const full = { projectId: project.id, assigneeId: bob.id };
    const task = await createTask(alice, { ...full, dueDate: daysFromToday(-1) });
    await createTask(alice, { dueDate: daysFromToday(1) });
    const p = { id: project.id };
    const t = { id: task.id };

    const calls: Call[] = [
      ['GET /health', 200],
      [
        'POST /auth/register',
        201,
        {},
        { name: 'Emma', email: 'emma@test.fr', password: 'Motdepasse1' },
      ],
      ['POST /auth/login', 200, {}, { email: alice.email, password: alice.password }],
      ['GET /auth/me', 200],
      ['PATCH /users/me', 200, {}, { name: 'Alice' }],
      ['GET /users', 200, { query: '?search=test' }],
      ['POST /projects', 201, {}, { name: 'Nouveau' }],
      ['GET /projects', 200],
      ['GET /projects/{id}', 200, p],
      ['PATCH /projects/{id}', 200, p, { endDate: null }],
      ['POST /projects/{id}/members', 201, p, { email: chloe.email }],
      ['GET /projects/{id}/members', 200, p],
      ['PATCH /projects/{id}/members/{userId}', 200, { ...p, userId: chloe.id }, { role: 'ADMIN' }],
      ['DELETE /projects/{id}/members/{userId}', 204, { ...p, userId: chloe.id }],
      ['POST /tasks', 201, {}, { title: 'Nouvelle', ...full }],
      ['GET /tasks', 200, { query: '?sort=dueDate' }],
      ['GET /tasks/{id}', 200, t],
      ['PATCH /tasks/{id}', 200, t, { description: 'Détail' }],
      ['GET /dashboard', 200],
      ['DELETE /tasks/{id}', 204, t],
      ['DELETE /projects/{id}', 204, p],
      ['POST /auth/logout', 204],
    ];
    const documented = Object.entries(buildOpenApiDocument().paths).flatMap(([path, methods]) =>
      Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`),
    );
    expect(calls.map(([route]) => route).sort()).toEqual(documented.sort());

    await check(await authCookieFor(alice), calls);
  });

  it('IT-DOC-02 : principales réponses d’erreur', async () => {
    const [alice, bob, mallory] = await Promise.all([createUser(), createUser(), createUser()]);
    const project = await createProject(alice);
    await addMember(project, bob);
    const task = await createTask(alice, { projectId: project.id });
    const p = { id: project.id };
    const t = { id: task.id };
    const aliceInProject = { ...p, userId: alice.id };

    await check(await authCookieFor(alice), [
      ['POST /auth/register', 409, {}, { name: 'Bob', email: bob.email, password: 'Motdepasse1' }],
      ['POST /auth/login', 401, {}, { email: alice.email, password: 'Mauvais123' }],
      ['PATCH /users/me', 400, {}, {}],
      ['PATCH /users/me', 401, {}, { currentPassword: 'Mauvais123', newPassword: 'Motdepasse2' }],
      ['PATCH /users/me', 409, {}, { email: bob.email }],
      ['GET /users', 400, { query: '?search=a' }],
      ['POST /projects/{id}/members', 404, p, { email: 'inconnu@test.fr' }],
      ['POST /projects/{id}/members', 409, p, { email: bob.email }],
      [
        'PATCH /projects/{id}/members/{userId}',
        404,
        { ...p, userId: mallory.id },
        { role: 'ADMIN' },
      ],
      ['PATCH /projects/{id}/members/{userId}', 409, aliceInProject, { role: 'MEMBER' }],
      ['DELETE /projects/{id}/members/{userId}', 409, aliceInProject],
      ['GET /tasks', 400, { query: '?status=INCONNU' }],
      ['POST /tasks', 400, {}, { title: 'X', projectId: project.id, assigneeId: mallory.id }],
    ]);
    await check(await authCookieFor(bob), [
      ['PATCH /projects/{id}', 403, p, { name: 'X' }],
      ['DELETE /projects/{id}', 403, p],
      ['POST /projects/{id}/members', 403, p, { email: mallory.email }],
      ['DELETE /projects/{id}/members/{userId}', 403, aliceInProject],
      ['PATCH /tasks/{id}', 403, t, { title: 'X' }],
      ['DELETE /tasks/{id}', 403, t],
    ]);
    await check(await authCookieFor(mallory), [
      ['GET /projects/{id}', 404, p],
      ['PATCH /projects/{id}', 404, p, { name: 'X' }],
      ['GET /projects/{id}/members', 404, p],
      ['POST /tasks', 403, {}, { title: 'X', projectId: project.id }],
      ['GET /tasks/{id}', 404, t],
      ['PATCH /tasks/{id}', 404, t, { title: 'X' }],
      ['DELETE /tasks/{id}', 404, t],
    ]);
  });

  it('IT-DOC-03 : 429 après 5 échecs, avec Retry-After', async () => {
    const credentials = { email: 'inconnu@test.fr', password: 'Mauvais123' };
    const login = () => request(app).post('/api/auth/login').send(credentials);
    for (let i = 0; i < 5; i++) expect((await login()).status).toBe(401);

    const res = await login();

    expect(res.status).toBe(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expectDocumented('POST /auth/login', res);
  });
});
