import type { MemberDto } from '@taskflow/shared';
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

const membersUrl = (project: { id: string }, user?: { id: string }) =>
  `/api/projects/${project.id}/members${user ? `/${user.id}` : ''}`;

const countAdmins = (project: { id: string }) =>
  prisma.projectMember.count({ where: { projectId: project.id, role: 'ADMIN' } });

const roleOf = async (project: { id: string }, user: { id: string }) =>
  (
    await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: project.id, userId: user.id } },
    })
  )?.role ?? null;

/** Alice ADMIN, Bob MEMBER, Mallory étrangère au projet. */
async function setup() {
  const [alice, bob, mallory] = await Promise.all([
    createUser({ name: 'Alice' }),
    createUser({ name: 'Bob' }),
    createUser({ name: 'Mallory' }),
  ]);
  const project = await createProject(alice);
  await addMember(project, bob);
  return { alice, bob, mallory, project };
}

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('IT-MEMB : authentification', () => {
  it('IT-MEMB-01 : toutes les routes membres exigent une session (401)', async () => {
    const responses = await Promise.all([
      request(app).get('/api/projects/p/members'),
      request(app).post('/api/projects/p/members').send({ email: 'a@b.fr' }),
      request(app).patch('/api/projects/p/members/u').send({ role: 'ADMIN' }),
      request(app).delete('/api/projects/p/members/u'),
    ]);
    expect(responses.map((r) => r.status)).toEqual([401, 401, 401, 401]);
  });
});

describe('IT-MEMB : liste (GET /members)', () => {
  it('IT-MEMB-02 : un simple membre voit la liste, dans l’ordre d’arrivée', async () => {
    const { bob, project } = await setup();
    const res = await (await as(bob)).get(membersUrl(project));
    expect(res.status).toBe(200);
    expect((res.body as MemberDto[]).map((m) => [m.name, m.role])).toEqual([
      ['Alice', 'ADMIN'],
      ['Bob', 'MEMBER'],
    ]);
    expect(Object.keys(res.body[0]).sort()).toEqual([
      'email',
      'joinedAt',
      'name',
      'role',
      'userId',
    ]);
  });

  it('IT-MEMB-03 : non membre ou projet inexistant → 404', async () => {
    const { mallory, project } = await setup();
    const api = await as(mallory);
    expect((await api.get(membersUrl(project))).status).toBe(404);
    expect((await api.get(membersUrl({ id: 'inexistant' }))).status).toBe(404);
  });
});

describe('IT-MEMB : ajout (POST /members)', () => {
  it('IT-MEMB-04 : ajoute par e-mail (casse et espaces ignorés), rôle MEMBER par défaut (201)', async () => {
    const { alice, project } = await setup();
    const carol = await createUser({ name: 'Carol', email: 'carol@test.local' });
    const res = await (await as(alice)).post(membersUrl(project), { email: '  Carol@TEST.local ' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      userId: carol.id,
      name: 'Carol',
      email: 'carol@test.local',
      role: 'MEMBER',
      joinedAt: expect.any(String),
    });
    expect((await (await as(carol)).get(`/api/projects/${project.id}`)).status).toBe(200);
  });

  it('IT-MEMB-05 : peut ajouter directement un ADMIN', async () => {
    const { alice, mallory, project } = await setup();
    const res = await (
      await as(alice)
    ).post(membersUrl(project), { email: mallory.email, role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(await roleOf(project, mallory)).toBe('ADMIN');
  });

  it('IT-MEMB-06 : e-mail inconnu → 404 rattaché au champ e-mail', async () => {
    const { alice, project } = await setup();
    const res = await (await as(alice)).post(membersUrl(project), { email: 'personne@test.local' });
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({ code: 'NOT_FOUND', details: [{ field: 'email' }] });
  });

  it('IT-MEMB-07 : déjà membre → 409, le rôle existant n’est pas modifié', async () => {
    const { alice, bob, project } = await setup();
    const res = await (
      await as(alice)
    ).post(membersUrl(project), { email: bob.email, role: 'ADMIN' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(await roleOf(project, bob)).toBe('MEMBER');
  });

  it('IT-MEMB-08 : même ajout envoyé 5 fois en même temps → un 201, quatre 409, jamais de 500', async () => {
    const { alice, mallory, project } = await setup();
    const api = await as(alice);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => api.post(membersUrl(project), { email: mallory.email })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    expect(await prisma.projectMember.count({ where: { projectId: project.id } })).toBe(3);
  });

  it.each([
    ['e-mail absent', {}, 'email'],
    ['e-mail mal formé', { email: 'pas-un-email' }, 'email'],
    ['rôle inconnu', { email: 'a@test.local', role: 'OWNER' }, 'role'],
  ])('IT-MEMB-09 : corps invalide, %s → 400', async (_label, body, field) => {
    const { alice, project } = await setup();
    const res = await (await as(alice)).post(membersUrl(project), body);
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe(field);
  });

  it('IT-MEMB-10 : simple membre → 403 (sans révéler si l’e-mail existe), non membre → 404', async () => {
    const { bob, mallory, project } = await setup();
    const asBob = await as(bob);
    const known = await asBob.post(membersUrl(project), { email: mallory.email });
    const unknown = await asBob.post(membersUrl(project), { email: 'personne@test.local' });
    expect(known.status).toBe(403);
    expect(unknown.body).toEqual(known.body);

    // Mallory ne peut pas s'inviter elle-même
    const self = await (await as(mallory)).post(membersUrl(project), { email: mallory.email });
    expect(self.status).toBe(404);
    expect(await roleOf(project, mallory)).toBeNull();
  });
});

describe('IT-MEMB : rôle (PATCH /members/:userId)', () => {
  it('IT-MEMB-11 : un ADMIN promeut un membre, qui obtient aussitôt les droits', async () => {
    const { alice, bob, project } = await setup();
    const res = await (await as(alice)).patch(membersUrl(project, bob), { role: 'ADMIN' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ userId: bob.id, name: 'Bob', role: 'ADMIN' });

    const rename = await (await as(bob)).patch(`/api/projects/${project.id}`, { name: 'Par Bob' });
    expect(rename.status).toBe(200);
  });

  it('IT-MEMB-12 : rétrograder le dernier ADMIN → 409 ; possible dès qu’il y en a un second', async () => {
    const { alice, bob, project } = await setup();
    const api = await as(alice);

    const last = await api.patch(membersUrl(project, alice), { role: 'MEMBER' });
    expect(last.status).toBe(409);
    expect(last.body.error).toMatchObject({ code: 'CONFLICT' });
    expect(await roleOf(project, alice)).toBe('ADMIN');

    await api.patch(membersUrl(project, bob), { role: 'ADMIN' });
    expect((await api.patch(membersUrl(project, alice), { role: 'MEMBER' })).status).toBe(200);
    expect(await countAdmins(project)).toBe(1);
  });

  it('IT-MEMB-13 : redonner le même rôle est sans effet (200), même au dernier ADMIN', async () => {
    const { alice, project } = await setup();
    const res = await (await as(alice)).patch(membersUrl(project, alice), { role: 'ADMIN' });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('ADMIN');
  });

  it('IT-MEMB-14 : un MEMBER ne peut pas se promouvoir (403), un non membre reçoit 404', async () => {
    const { bob, mallory, project } = await setup();
    const promote = { role: 'ADMIN' };
    expect((await (await as(bob)).patch(membersUrl(project, bob), promote)).status).toBe(403);
    expect((await (await as(mallory)).patch(membersUrl(project, bob), promote)).status).toBe(404);
    expect(await countAdmins(project)).toBe(1);
  });

  it('IT-MEMB-15 : membre visé inconnu → 404, rôle absent ou invalide → 400', async () => {
    const { alice, bob, mallory, project } = await setup();
    const api = await as(alice);
    expect((await api.patch(membersUrl(project, mallory), { role: 'ADMIN' })).status).toBe(404);
    expect((await api.patch(membersUrl(project, bob), {})).status).toBe(400);
    expect((await api.patch(membersUrl(project, bob), { role: 'OWNER' })).status).toBe(400);
  });
});

describe('IT-MEMB : retrait et départ (DELETE /members/:userId)', () => {
  it('IT-MEMB-16 : un ADMIN retire un membre, qui perd l’accès (204)', async () => {
    const { alice, bob, project } = await setup();
    const res = await (await as(alice)).delete(membersUrl(project, bob));
    expect(res.status).toBe(204);
    expect((await (await as(bob)).get(`/api/projects/${project.id}`)).status).toBe(404);
  });

  it('IT-MEMB-17 : ses tâches de CE projet sont désassignées, pas celles d’un autre projet', async () => {
    const { alice, bob, project } = await setup();
    const other = await createProject(alice);
    await addMember(other, bob);
    const inProject = await createTask(alice, { projectId: project.id, assigneeId: bob.id });
    const alicesTask = await createTask(alice, { projectId: project.id, assigneeId: alice.id });
    const inOther = await createTask(alice, { projectId: other.id, assigneeId: bob.id });
    const personal = await createTask(bob, { assigneeId: bob.id });

    expect((await (await as(alice)).delete(membersUrl(project, bob))).status).toBe(204);

    const assignees = Object.fromEntries(
      (await prisma.task.findMany()).map((t) => [t.id, t.assigneeId]),
    );
    expect(assignees).toEqual({
      [inProject.id]: null,
      [alicesTask.id]: alice.id,
      [inOther.id]: bob.id,
      [personal.id]: bob.id,
    });
    // Sans la désassignation, Bob verrait encore la tâche via accessibleTasksWhere
    expect((await (await as(bob)).get(`/api/tasks/${inProject.id}`)).status).toBe(404);
  });

  it('IT-MEMB-18 : un MEMBER quitte le projet lui-même, ses tâches sont désassignées', async () => {
    const { alice, bob, project } = await setup();
    const task = await createTask(alice, { projectId: project.id, assigneeId: bob.id });
    expect((await (await as(bob)).delete(membersUrl(project, bob))).status).toBe(204);
    expect(await roleOf(project, bob)).toBeNull();
    const after = await prisma.task.findUniqueOrThrow({ where: { id: task.id } });
    expect(after.assigneeId).toBeNull();
  });

  it('IT-MEMB-19 : un MEMBER ne peut retirer personne d’autre (403), un non membre reçoit 404', async () => {
    const { alice, bob, mallory, project } = await setup();
    expect((await (await as(bob)).delete(membersUrl(project, alice))).status).toBe(403);
    expect((await (await as(mallory)).delete(membersUrl(project, bob))).status).toBe(404);
    expect((await (await as(mallory)).delete(membersUrl(project, mallory))).status).toBe(404);
    expect(await prisma.projectMember.count()).toBe(2);
  });

  it('IT-MEMB-20 : le dernier ADMIN ne peut pas partir (409) et garde ses tâches', async () => {
    const { alice, project } = await setup();
    const task = await createTask(alice, { projectId: project.id, assigneeId: alice.id });
    const res = await (await as(alice)).delete(membersUrl(project, alice));
    expect(res.status).toBe(409);
    expect(res.body.error.message).toContain('au moins un administrateur');
    const after = await prisma.task.findUniqueOrThrow({ where: { id: task.id } });
    expect(after.assigneeId).toBe(alice.id);
  });

  it('IT-MEMB-21 : retirer quelqu’un qui n’est pas membre → 404', async () => {
    const { alice, mallory, project } = await setup();
    expect((await (await as(alice)).delete(membersUrl(project, mallory))).status).toBe(404);
  });
});

/** Répète un scénario concurrent : un seul essai pourrait réussir par chance. */
const ROUNDS = 10;

describe('IT-MEMB : accès concurrents', () => {
  async function twoAdmins() {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const project = await createProject(alice);
    await addMember(project, bob, 'ADMIN');
    return { alice, bob, project, asAlice: await as(alice), asBob: await as(bob) };
  }

  it('IT-MEMB-22 : deux admins partent en même temps → un seul y arrive, il reste un ADMIN', async () => {
    for (let i = 0; i < ROUNDS; i++) {
      const { alice, bob, project, asAlice, asBob } = await twoAdmins();
      const results = await Promise.all([
        asAlice.delete(membersUrl(project, alice)),
        asBob.delete(membersUrl(project, bob)),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
      expect(await countAdmins(project)).toBe(1);
    }
  });

  it('IT-MEMB-23 : deux admins se rétrogradent l’un l’autre → le second a déjà perdu ses droits (403)', async () => {
    for (let i = 0; i < ROUNDS; i++) {
      const { alice, bob, project, asAlice, asBob } = await twoAdmins();
      const results = await Promise.all([
        asAlice.patch(membersUrl(project, bob), { role: 'MEMBER' }),
        asBob.patch(membersUrl(project, alice), { role: 'MEMBER' }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 403]);
      expect(await countAdmins(project)).toBe(1);
    }
  });

  it('IT-MEMB-24 : deux admins se retirent l’un l’autre → le second n’est déjà plus membre (404)', async () => {
    for (let i = 0; i < ROUNDS; i++) {
      const { alice, bob, project, asAlice, asBob } = await twoAdmins();
      const results = await Promise.all([
        asAlice.delete(membersUrl(project, bob)),
        asBob.delete(membersUrl(project, alice)),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([204, 404]);
      expect(await countAdmins(project)).toBe(1);
    }
  });

  it('IT-MEMB-25 : les droits sont relus après l’attente du verrou, pas avant', async () => {
    const { bob, project, asBob } = await twoAdmins();
    const carol = await createUser();
    let pending: Promise<{ status: number }> | undefined;

    // Une transaction tient le verrou et rétrograde Bob pendant que sa requête attend.
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Project" WHERE "id" = ${project.id} FOR NO KEY UPDATE`;
      pending = asBob.post(membersUrl(project), { email: carol.email }).then((r) => r);
      await new Promise((resolve) => setTimeout(resolve, 300));
      await tx.projectMember.update({
        where: { projectId_userId: { projectId: project.id, userId: bob.id } },
        data: { role: 'MEMBER' },
      });
    });

    expect((await pending!).status).toBe(403);
    expect(await roleOf(project, carol)).toBeNull();
  });
});
