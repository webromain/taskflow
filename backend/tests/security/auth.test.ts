import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_COOKIE_NAME } from '../../src/lib/authCookie';
import { signSessionToken } from '../../src/lib/jwt';
import { BCRYPT_ROUNDS } from '../../src/lib/password';
import { prisma } from '../../src/lib/prisma';
import { makeTestApp, TEST_JWT_SECRET } from '../helpers/app';
import { authCookieFor } from '../helpers/auth';
import { resetDatabase } from '../helpers/db';
import { createUser } from '../helpers/factories';
import {
  createScene,
  PRIVATE_ROUTES,
  send,
  sessionCookie,
  snapshot,
  type TestApp,
} from './helpers';

const PASSWORD = 'Motdepasse1';
const WRONG = 'Mauvais123';

/** Une application par test : le compteur de tentatives repart de zéro. */
let app: TestApp;
const register = (email: string, password = PASSWORD) =>
  send(app, 'post', '/api/auth/register', undefined, { name: 'Alice', email, password });
const login = (email: string, password: string) =>
  send(app, 'post', '/api/auth/login', undefined, { email, password });

beforeEach(async () => {
  await resetDatabase();
  app = makeTestApp();
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(() => prisma.$disconnect());

describe('SEC : stockage du mot de passe', () => {
  it('SEC-01 : le mot de passe est stocké hashé avec bcrypt, au coût prévu et avec un sel par compte', async () => {
    const res = await register('alice@test.fr');
    await register('bob@test.fr'); // même mot de passe
    await send(app, 'patch', '/api/users/me', sessionCookie(res), {
      currentPassword: PASSWORD,
      newPassword: 'Nouveau123',
    }).expect(200);
    await register('carol@test.fr');

    const users = await prisma.user.findMany({ orderBy: { email: 'asc' } });
    expect(users).toHaveLength(3);
    for (const user of users) {
      expect(user.passwordHash).toMatch(/^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/);
      expect(bcrypt.getRounds(user.passwordHash)).toBe(BCRYPT_ROUNDS);
      expect(JSON.stringify(user)).not.toMatch(/Motdepasse1|Nouveau123/);
    }
    expect(BCRYPT_ROUNDS).toBeGreaterThanOrEqual(10);
    // Même mot de passe, hash différents : deux comptes identiques ne se repèrent pas.
    expect(users[1]!.passwordHash).not.toBe(users[2]!.passwordHash);
  });

  it('SEC-02 : ni le hash ni le mot de passe n’apparaissent dans une réponse', async () => {
    const { alice, bob, project, projectTask } = await createScene();
    const cookie = await authCookieFor(alice);
    const dueDate = new Date().toISOString().slice(0, 10);

    const responses = [
      await register('nouveau@test.fr'),
      await login(alice.email, alice.password),
      await login(alice.email, WRONG),
      await send(app, 'get', '/api/auth/me', cookie),
      await send(app, 'patch', '/api/users/me', cookie, { name: 'Alice M.' }),
      await send(app, 'get', '/api/users?search=test', cookie),
      await send(app, 'get', '/api/projects', cookie),
      await send(app, 'post', '/api/projects', cookie, { name: 'Nouveau' }),
      await send(app, 'get', `/api/projects/${project.id}`, cookie),
      await send(app, 'patch', `/api/projects/${project.id}`, cookie, { name: 'Renommé' }),
      await send(app, 'get', `/api/projects/${project.id}/members`, cookie),
      await send(app, 'post', `/api/projects/${project.id}/members`, cookie, {
        email: 'mallory@test.fr',
      }),
      await send(app, 'patch', `/api/projects/${project.id}/members/${bob.id}`, cookie, {
        role: 'ADMIN',
      }),
      await send(app, 'post', '/api/tasks', cookie, { title: 'Nouvelle tâche' }),
      await send(app, 'patch', `/api/tasks/${projectTask.id}`, cookie, {
        assigneeId: bob.id,
        dueDate,
      }),
      await send(app, 'get', `/api/tasks/${projectTask.id}`, cookie),
      await send(app, 'get', '/api/tasks', cookie),
      await send(app, 'get', '/api/dashboard', cookie),
    ];

    const hashes = (await prisma.user.findMany()).map((u) => u.passwordHash);
    for (const res of responses) {
      expect(res.text.length).toBeGreaterThan(2); // chaque réponse a un contenu à vérifier
      expect(res.text).not.toMatch(/password|\$2[aby]\$/i);
      for (const secret of [...hashes, PASSWORD, alice.password, WRONG]) {
        expect(res.text).not.toContain(secret);
      }
    }
    expect(responses.map((r) => r.status)).toEqual([
      201, 200, 401, 200, 200, 200, 200, 201, 200, 200, 200, 201, 200, 201, 200, 200, 200, 200,
    ]);
  });
});

describe('SEC : jeton de session', () => {
  const me = (token: string) => send(app, 'get', '/api/auth/me', `${AUTH_COOKIE_NAME}=${token}`);
  const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const exp = () => Math.floor(Date.now() / 1000) + 3600;

  it('SEC-03 : un jeton falsifié est refusé (signature, contenu, algorithme)', async () => {
    const alice = await createUser();
    const mallory = await createUser();
    const key = new TextEncoder().encode(TEST_JWT_SECRET);
    const valid = await signSessionToken(mallory.id, TEST_JWT_SECRET);
    const [header, , signature] = valid.split('.');
    expect((await me(valid)).body.user.id).toBe(mallory.id); // témoin : le vrai jeton passe

    const alicePayload = base64({ sub: alice.id, exp: exp() });
    const forged: Record<string, string> = {
      'autre secret': await signSessionToken(alice.id, 'un-autre-secret-de-plus-de-32-caracteres'),
      'contenu remplacé, signature d’origine': `${header}.${alicePayload}.${signature}`,
      'signature retirée': `${header}.${alicePayload}.`,
      'alg none': `${base64({ alg: 'none' })}.${alicePayload}.`,
      'alg None (casse)': `${base64({ alg: 'None', typ: 'JWT' })}.${alicePayload}.`,
      'alg none + signature': `${base64({ alg: 'none' })}.${alicePayload}.${signature}`,
      'autre algorithme que HS256': await new SignJWT()
        .setProtectedHeader({ alg: 'HS512' })
        .setSubject(alice.id)
        .setExpirationTime(exp())
        .sign(key),
      'sans utilisateur': await new SignJWT()
        .setProtectedHeader({ alg: 'HS256' })
        .setExpirationTime(exp())
        .sign(key),
      'pas un JWT': 'nimportequoi',
      'identifiant brut': alice.id,
    };
    for (const [name, token] of Object.entries(forged)) {
      const res = await me(token);
      expect(res.status, name).toBe(401);
      expect(res.body.error.code, name).toBe('UNAUTHORIZED');
    }
  });

  it('SEC-04 : un jeton expiré est refusé, même d’une seconde', async () => {
    const alice = await createUser();
    expect((await me(await signSessionToken(alice.id, TEST_JWT_SECRET, 60))).status).toBe(200);
    for (const seconds of [-1, -3600]) {
      const token = await signSessionToken(alice.id, TEST_JWT_SECRET, seconds);
      expect((await me(token)).status).toBe(401);
    }
  });

  it('SEC-05 : la session d’un utilisateur supprimé est refusée partout', async () => {
    const alice = await createUser();
    const cookie = await authCookieFor(alice);
    expect((await send(app, 'get', '/api/tasks', cookie)).status).toBe(200);

    await prisma.user.delete({ where: { id: alice.id } });

    for (const [method, path] of PRIVATE_ROUTES) {
      expect((await send(app, method, path, cookie)).status, `${method} ${path}`).toBe(401);
    }
  });

  it('SEC-06 : cookie HttpOnly, SameSite=Strict, et Secure en production', async () => {
    const alice = await createUser();
    for (const secureCookies of [false, true]) {
      app = makeTestApp({ secureCookies });
      const cookies = [
        sessionCookie(await register(`nouveau-${secureCookies}@test.fr`)),
        sessionCookie(await login(alice.email, alice.password)),
        sessionCookie(await send(app, 'post', '/api/auth/logout')),
      ];
      for (const cookie of cookies) {
        const attributes = cookie!.split('; ').slice(1);
        expect(attributes).toContain('HttpOnly');
        expect(attributes).toContain('SameSite=Strict');
        expect(attributes).toContain('Path=/');
        expect(attributes.includes('Secure')).toBe(secureCookies);
        // Pas de Domain : le cookie n'est pas partagé avec les sous-domaines.
        expect(cookie).not.toMatch(/Domain=/i);
      }
    }
  });

  it('SEC-07 : toutes les routes privées répondent 401 sans session, sans rien modifier', async () => {
    const { bob, project, personalTask } = await createScene();
    const before = await snapshot();
    // Garde-fou : la liste est lue dans les routeurs, elle ne doit pas se vider en silence.
    expect(PRIVATE_ROUTES.length).toBeGreaterThanOrEqual(18);

    for (const [method, path] of PRIVATE_ROUTES) {
      const id = path.startsWith('/api/tasks') ? personalTask.id : project.id;
      const url = path.replace(':id', id).replace(':userId', bob.id);
      const res = await send(app, method, url, undefined, { name: 'Piraté', title: 'Piraté' });
      expect(res.status, `${method} ${path}`).toBe(401);
      expect(res.body, `${method} ${path}`).toEqual({
        error: { code: 'UNAUTHORIZED', message: 'Authentification requise' },
      });
    }
    expect(await snapshot()).toEqual(before);
  });
});

describe('SEC : attaques sur la connexion', () => {
  it('SEC-08 : force brute : 429 dès la 6e tentative, même avec le bon mot de passe', async () => {
    const alice = await createUser({ email: 'alice@test.fr' });
    const variants = [
      'alice@test.fr',
      'ALICE@test.fr',
      'Alice@Test.FR',
      ' alice@test.fr ',
      'aLiCe@tEsT.fR',
    ];
    for (const email of variants) expect((await login(email, WRONG)).status).toBe(401);

    const blocked = await login('ALICE@TEST.FR', alice.password);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(sessionCookie(blocked)).toBeUndefined();
  });

  it('SEC-09 : force brute en parallèle, avec variantes de casse : 5 mots de passe testés au plus', async () => {
    await createUser({ email: 'alice@test.fr' });
    const compare = vi.spyOn(bcrypt, 'compare');

    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        login(i % 2 ? 'alice@test.fr' : 'ALICE@Test.fr', `${WRONG}${i}`),
      ),
    );

    const count = (status: number) => responses.filter((r) => r.status === status).length;
    expect(count(401)).toBe(5);
    expect(count(429)).toBe(15);
    expect(compare).toHaveBeenCalledTimes(5);
  });

  it('SEC-10 : énumération de comptes : e-mail connu ou inconnu, réponses identiques', async () => {
    await register('alice@test.fr'); // hash au coût de production
    const compare = vi.spyOn(bcrypt, 'compare');

    // 6 tentatives : la limite (429) ne doit pas trahir non plus l'existence du compte.
    for (let attempt = 1; attempt <= 6; attempt++) {
      const known = await login('alice@test.fr', WRONG);
      const unknown = await login('inconnu@test.fr', WRONG);
      expect(known.status).toBe(attempt <= 5 ? 401 : 429);
      expect(unknown.status).toBe(known.status);
      expect(unknown.text).toBe(known.text);
      expect(Object.keys(unknown.headers).sort()).toEqual(Object.keys(known.headers).sort());
    }
    // Même travail bcrypt dans les deux cas : le temps de réponse ne distingue pas les comptes.
    expect(compare).toHaveBeenCalledTimes(10);
    for (const [, hash] of compare.mock.calls) expect(bcrypt.getRounds(hash)).toBe(BCRYPT_ROUNDS);
  });

  it('SEC-29 : aucun mot de passe accepté n’est tronqué par bcrypt (72 octets)', async () => {
    const accepted = 'a1' + 'é'.repeat(35); // 72 octets
    expect((await register('alice@test.fr', accepted)).status).toBe(201);
    expect((await login('alice@test.fr', accepted)).status).toBe(200);
    expect((await login('alice@test.fr', 'a1' + 'é'.repeat(34) + 'è')).status).toBe(401);

    // 73 octets : bcrypt ignorerait la fin, des mots de passe différents ouvriraient le compte.
    const res = await register('bob@test.fr', 'a1x' + 'é'.repeat(35));
    expect(res.status).toBe(400);
    expect(res.body.error.details).toMatchObject([{ field: 'password' }]);
    expect(await prisma.user.count()).toBe(1);
  });
});
