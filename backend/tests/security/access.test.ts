import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { makeTestApp } from '../helpers/app';
import { authCookieFor } from '../helpers/auth';
import { resetDatabase } from '../helpers/db';
import { addMember, createTask, createUser, daysFromToday } from '../helpers/factories';
import { createScene, type Method, send, snapshot } from './helpers';

const app = makeTestApp();
let scene: Awaited<ReturnType<typeof createScene>>;

beforeEach(async () => {
  await resetDatabase();
  scene = await createScene();
});
afterAll(() => prisma.$disconnect());

describe('SEC : accès aux données d’autrui (IDOR)', () => {
  it('SEC-11 : lecture : un étranger ne voit ni tâche, ni projet, ni membre', async () => {
    const { alice, mallory, project, personalTask, projectTask } = scene;
    // Une tâche en retard, pour que le tableau de bord ait quelque chose à divulguer.
    await createTask(alice, { title: 'Retard secret', dueDate: daysFromToday(-1) });
    const cookie = await authCookieFor(mallory);
    const aliceCookie = await authCookieFor(alice);

    for (const [path, kind] of [
      [`/api/tasks/${personalTask.id}`, 'tasks'],
      [`/api/tasks/${projectTask.id}`, 'tasks'],
      [`/api/projects/${project.id}`, 'projects'],
      [`/api/projects/${project.id}/members`, 'projects'],
    ] as const) {
      expect((await send(app, 'get', path, aliceCookie)).status, path).toBe(200); // témoin
      const res = await send(app, 'get', path, cookie);
      const missing = await send(app, 'get', `/api/${kind}/inexistant`, cookie);
      expect(res.status, path).toBe(404);
      expect(res.text, path).toBe(missing.text); // l'existence n'est pas révélée
    }

    for (const path of [
      '/api/tasks',
      '/api/tasks?q=secret',
      `/api/tasks?projectId=${project.id}`,
      `/api/tasks?assigneeId=${alice.id}`,
      '/api/projects',
      '/api/dashboard',
    ]) {
      const res = await send(app, 'get', path, cookie);
      expect(res.status, path).toBe(200);
      expect(res.text, path).not.toMatch(/secr|confidentiel/);
      if (path.startsWith('/api/tasks')) expect(res.body.total, path).toBe(0);
    }
    const dashboard = await send(app, 'get', '/api/dashboard', cookie);
    expect(dashboard.body.counts).toEqual({ TODO: 0, IN_PROGRESS: 0, DONE: 0 });
  });

  it('SEC-12 : écriture : un étranger ne modifie ni ne supprime rien', async () => {
    const { bob, mallory, project, personalTask, projectTask } = scene;
    const cookie = await authCookieFor(mallory);
    const before = await snapshot();

    const attacks: [Method, string, object | undefined, number][] = [
      ['patch', `/api/tasks/${personalTask.id}`, { title: 'Piratée' }, 404],
      ['patch', `/api/tasks/${projectTask.id}`, { assigneeId: mallory.id }, 404],
      ['delete', `/api/tasks/${personalTask.id}`, undefined, 404],
      ['delete', `/api/tasks/${projectTask.id}`, undefined, 404],
      ['post', '/api/tasks', { title: 'Intrusion', projectId: project.id }, 403],
      ['patch', `/api/projects/${project.id}`, { name: 'Piraté' }, 404],
      ['delete', `/api/projects/${project.id}`, undefined, 404],
      ['post', `/api/projects/${project.id}/members`, { email: mallory.email }, 404],
      ['patch', `/api/projects/${project.id}/members/${bob.id}`, { role: 'ADMIN' }, 404],
      ['delete', `/api/projects/${project.id}/members/${bob.id}`, undefined, 404],
    ];
    for (const [method, path, body, status] of attacks) {
      const res = await send(app, method, path, cookie, body);
      expect(res.status, `${method} ${path}`).toBe(status);
    }
    expect(await snapshot()).toEqual(before);
  });
});

describe('SEC : droits dans un projet', () => {
  it('SEC-13 : élévation de privilège : un MEMBER ne peut faire aucune action d’ADMIN', async () => {
    const { alice, bob, mallory, project, projectTask } = scene;
    const cookie = await authCookieFor(bob);
    const base = `/api/projects/${project.id}`;
    const before = await snapshot();

    const attacks: [Method, string, object | undefined][] = [
      ['patch', `${base}/members/${bob.id}`, { role: 'ADMIN' }],
      ['patch', `${base}/members/${alice.id}`, { role: 'MEMBER' }],
      ['delete', `${base}/members/${alice.id}`, undefined],
      ['post', `${base}/members`, { email: mallory.email, role: 'ADMIN' }],
      ['patch', base, { name: 'Piraté' }],
      ['delete', base, undefined],
      ['patch', `/api/tasks/${projectTask.id}`, { status: 'DONE' }],
      ['delete', `/api/tasks/${projectTask.id}`, undefined],
    ];
    for (const [method, path, body] of attacks) {
      const res = await send(app, method, path, cookie, body);
      expect(res.status, `${method} ${path}`).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
    expect(await snapshot()).toEqual(before);
  });

  it('SEC-14 : un membre retiré perd tout accès immédiatement, avec la même session', async () => {
    const { alice, bob, project } = scene;
    const assigned = await createTask(alice, {
      projectId: project.id,
      assigneeId: bob.id,
      dueDate: daysFromToday(-1),
    });
    const cookie = await authCookieFor(bob);
    const base = `/api/projects/${project.id}`;
    expect((await send(app, 'get', `/api/tasks/${assigned.id}`, cookie)).status).toBe(200);
    expect((await send(app, 'get', '/api/dashboard', cookie)).body.overdue).toHaveLength(1);

    const adminCookie = await authCookieFor(alice);
    await send(app, 'delete', `${base}/members/${bob.id}`, adminCookie).expect(204);

    for (const [method, path, body] of [
      ['get', base, undefined],
      ['get', `${base}/members`, undefined],
      ['post', `${base}/members`, { email: bob.email }], // se réinviter
      ['get', `/api/tasks/${assigned.id}`, undefined],
      ['patch', `/api/tasks/${assigned.id}`, { status: 'DONE' }],
    ] as [Method, string, object | undefined][]) {
      const res = await send(app, method, path, cookie, body);
      expect(res.status, `${method} ${path}`).toBe(404);
    }
    expect((await send(app, 'get', '/api/tasks', cookie)).body.total).toBe(0);
    expect((await send(app, 'get', '/api/projects', cookie)).body).toEqual([]);
    expect((await send(app, 'get', '/api/dashboard', cookie)).body).toEqual({
      counts: { TODO: 0, IN_PROGRESS: 0, DONE: 0 },
      overdue: [],
      dueSoon: [],
    });
  });

  it('SEC-15 : un ADMIN rétrogradé perd ses droits immédiatement, avec la même session', async () => {
    const { alice, project } = scene;
    const carol = await createUser();
    await addMember(project, carol, 'ADMIN');
    const cookie = await authCookieFor(carol);
    const base = `/api/projects/${project.id}`;
    expect((await send(app, 'patch', base, cookie, { name: 'Par Carol' })).status).toBe(200);

    await send(app, 'patch', `${base}/members/${carol.id}`, await authCookieFor(alice), {
      role: 'MEMBER',
    }).expect(200);

    expect((await send(app, 'patch', base, cookie, { name: 'Encore' })).status).toBe(403);
    expect((await send(app, 'delete', base, cookie)).status).toBe(403);
    const stored = await prisma.project.findUniqueOrThrow({ where: { id: project.id } });
    expect(stored.name).toBe('Par Carol');
  });
});

describe('SEC : champs réservés au serveur (mass assignment)', () => {
  it('SEC-16 : id, passwordHash, creatorId, rôle… ne peuvent pas être imposés par le client', async () => {
    const { alice, mallory, project, personalTask } = scene;
    const cookie = await authCookieFor(alice);
    const before = await snapshot();

    const attacks: [Method, string, object][] = [
      ['patch', '/api/users/me', { name: 'X', id: 'choisi' }],
      ['patch', '/api/users/me', { name: 'X', passwordHash: 'x' }],
      ['patch', '/api/users/me', { name: 'X', createdAt: '2000-01-01' }],
      ['post', '/api/tasks', { title: 'X', creatorId: mallory.id }],
      ['post', '/api/tasks', { title: 'X', id: 'choisi' }],
      ['patch', `/api/tasks/${personalTask.id}`, { title: 'X', creatorId: mallory.id }],
      ['post', '/api/projects', { name: 'X', createdById: mallory.id }],
      ['post', '/api/projects', { name: 'X', members: [{ userId: mallory.id }] }],
      ['patch', `/api/projects/${project.id}`, { name: 'X', createdById: mallory.id }],
      ['post', `/api/projects/${project.id}/members`, { email: mallory.email, userId: alice.id }],
    ];
    for (const [method, path, body] of attacks) {
      const res = await send(app, method, path, cookie, body);
      expect(res.status, `${method} ${path} ${JSON.stringify(body)}`).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    expect(await snapshot()).toEqual(before);

    // L'inscription ignore les champs en trop au lieu de les refuser : ils restent sans effet.
    const res = await send(app, 'post', '/api/auth/register', undefined, {
      name: 'Eve',
      email: 'eve@test.fr',
      password: 'Motdepasse1',
      id: 'choisi',
      passwordHash: 'choisi',
      createdAt: '2000-01-01T00:00:00.000Z',
      memberships: { create: { projectId: project.id, role: 'ADMIN' } },
    });
    expect(res.status).toBe(201);
    const eve = await prisma.user.findUniqueOrThrow({
      where: { email: 'eve@test.fr' },
      include: { memberships: true },
    });
    expect(eve.id).not.toBe('choisi');
    expect(eve.passwordHash).toMatch(/^\$2/);
    expect(eve.createdAt.getUTCFullYear()).toBeGreaterThan(2000);
    expect(eve.memberships).toEqual([]);
  });
});
