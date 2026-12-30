import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_COOKIE_NAME } from '../../src/lib/authCookie';
import { verifySessionToken } from '../../src/lib/jwt';
import { BCRYPT_ROUNDS, verifyPassword } from '../../src/lib/password';
import { prisma } from '../../src/lib/prisma';
import { makeTestApp, TEST_JWT_SECRET } from '../helpers/app';
import { authCookieFor } from '../helpers/auth';
import { resetDatabase } from '../helpers/db';
import { createUser } from '../helpers/factories';

const valid = { name: 'Alice Martin', email: 'alice@test.fr', password: 'Motdepasse1' };
const BAD_CREDENTIALS = {
  error: { code: 'UNAUTHORIZED', message: 'Email ou mot de passe incorrect' },
};

/** Une application par test : le compteur de tentatives repart de zéro. */
let app: ReturnType<typeof makeTestApp>;
const post = (path: string, body?: object) => request(app).post(`/api/auth${path}`).send(body);

/** En-tête Set-Cookie de la session, ou undefined. */
function sessionCookie(res: request.Response): string | undefined {
  const cookies = (res.headers['set-cookie'] ?? []) as unknown as string[];
  return cookies.find((c) => c.startsWith(`${AUTH_COOKIE_NAME}=`));
}
const cookieValue = (setCookie: string) => setCookie.split(';')[0]!.split('=')[1]!;

beforeEach(async () => {
  await resetDatabase();
  app = makeTestApp();
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(() => prisma.$disconnect());

describe('IT-AUTH : inscription (POST /api/auth/register)', () => {
  it('IT-AUTH-01 : crée le compte (201), hashe le mot de passe et ouvre la session', async () => {
    const res = await post('/register', { ...valid, email: '  Alice@Test.FR ' });

    expect(res.status).toBe(201);
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'alice@test.fr' } });
    expect(res.body).toEqual({
      user: {
        id: stored.id,
        name: 'Alice Martin',
        email: 'alice@test.fr',
        createdAt: stored.createdAt.toISOString(),
      },
    });
    expect(stored.passwordHash).not.toContain(valid.password);
    expect(await verifyPassword(valid.password, stored.passwordHash)).toBe(true);

    const cookie = sessionCookie(res)!;
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Max-Age=604800/);
    expect(cookie).not.toMatch(/Secure/);
    expect(await verifySessionToken(cookieValue(cookie), TEST_JWT_SECRET)).toBe(stored.id);
  });

  it('IT-AUTH-02 : e-mail déjà utilisé, quelle que soit la casse → 409 sans cookie', async () => {
    await createUser({ email: 'alice@test.fr' });

    const res = await post('/register', { ...valid, email: 'ALICE@test.fr' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: 'CONFLICT', message: 'Cette adresse e-mail est déjà utilisée' },
    });
    expect(sessionCookie(res)).toBeUndefined();
    expect(await prisma.user.count()).toBe(1);
  });

  it('IT-AUTH-03 : inscriptions simultanées avec le même e-mail → un seul 201, les autres 409', async () => {
    const responses = await Promise.all(Array.from({ length: 5 }, () => post('/register', valid)));

    expect(responses.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    expect(await prisma.user.count()).toBe(1);
  });

  it('IT-AUTH-04 : données invalides → 400 avec le détail de chaque champ', async () => {
    const res = await post('/register', { name: 'A', email: 'pas-un-email', password: 'court1' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d: { field: string }) => d.field)).toEqual([
      'name',
      'email',
      'password',
    ]);
    expect(await prisma.user.count()).toBe(0);
  });

  it('IT-AUTH-05 : corps absent ou nom contenant un octet nul → 400 (jamais 500)', async () => {
    expect((await request(app).post('/api/auth/register')).status).toBe(400);

    const res = await post('/register', { ...valid, name: 'Al\0ice' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('name');
  });

  it('IT-AUTH-06 : les champs non prévus (id, passwordHash) sont ignorés', async () => {
    const res = await post('/register', { ...valid, id: 'choisi', passwordHash: 'x' });

    expect(res.status).toBe(201);
    expect(res.body.user.id).not.toBe('choisi');
  });
});

describe('IT-AUTH : connexion (POST /api/auth/login)', () => {
  it('IT-AUTH-07 : identifiants corrects → 200, utilisateur public et cookie de session', async () => {
    const alice = await createUser({ name: 'Alice', email: 'alice@test.fr' });

    const res = await post('/login', { email: ' ALICE@test.fr ', password: alice.password });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: {
        id: alice.id,
        name: 'Alice',
        email: 'alice@test.fr',
        createdAt: alice.createdAt.toISOString(),
      },
    });
    expect(await verifySessionToken(cookieValue(sessionCookie(res)!), TEST_JWT_SECRET)).toBe(
      alice.id,
    );
  });

  it('IT-AUTH-08 : e-mail inconnu et mauvais mot de passe donnent exactement la même réponse', async () => {
    await createUser({ email: 'alice@test.fr' });

    const wrongPassword = await post('/login', { email: 'alice@test.fr', password: 'Mauvais123' });
    const unknownEmail = await post('/login', { email: 'inconnu@test.fr', password: 'Mauvais123' });

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.body).toEqual(BAD_CREDENTIALS);
      expect(sessionCookie(res)).toBeUndefined();
    }
  });

  it('IT-AUTH-09 : un e-mail inconnu coûte aussi une comparaison bcrypt au coût de production', async () => {
    const compare = vi.spyOn(bcrypt, 'compare');

    await post('/login', { email: 'inconnu@test.fr', password: 'Mauvais123' });

    expect(compare).toHaveBeenCalledTimes(1);
    expect(bcrypt.getRounds(compare.mock.calls[0]![1])).toBe(BCRYPT_ROUNDS);
  });

  it('IT-AUTH-10 : champs manquants → 400', async () => {
    const res = await post('/login', { email: 'alice@test.fr', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field: 'password', message: 'Le mot de passe est obligatoire' },
    ]);
    expect((await request(app).post('/api/auth/login')).status).toBe(400);
  });

  it('IT-AUTH-11 : la 6e tentative après 5 échecs renvoie 429, même avec le bon mot de passe', async () => {
    const alice = await createUser({ email: 'alice@test.fr' });
    const bob = await createUser({ email: 'bob@test.fr' });
    for (let i = 0; i < 5; i++) {
      expect((await post('/login', { email: alice.email, password: 'Mauvais123' })).status).toBe(
        401,
      );
    }

    const blocked = await post('/login', { email: alice.email, password: alice.password });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(sessionCookie(blocked)).toBeUndefined();

    // Les autres comptes ne sont pas pénalisés.
    expect((await post('/login', { email: bob.email, password: bob.password })).status).toBe(200);
  });

  it('IT-AUTH-12 : 10 tentatives simultanées → 5 vérifiées, 5 bloquées', async () => {
    const alice = await createUser({ email: 'alice@test.fr' });

    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        post('/login', { email: alice.email, password: 'Mauvais123' }),
      ),
    );

    expect(responses.filter((r) => r.status === 401)).toHaveLength(5);
    expect(responses.filter((r) => r.status === 429)).toHaveLength(5);
  });

  it('IT-AUTH-13 : les connexions réussies ne sont pas comptées', async () => {
    const alice = await createUser({ email: 'alice@test.fr' });
    for (let i = 0; i < 8; i++) {
      expect((await post('/login', { email: alice.email, password: alice.password })).status).toBe(
        200,
      );
    }
  });

  it('IT-AUTH-14 : en production, le cookie est marqué Secure', async () => {
    const alice = await createUser();
    app = makeTestApp({ secureCookies: true });

    const res = await post('/login', { email: alice.email, password: alice.password });

    expect(sessionCookie(res)).toMatch(/Secure/);
  });
});

describe('IT-AUTH : session (GET /api/auth/me, POST /api/auth/logout)', () => {
  it('IT-AUTH-15 : /me renvoie l’utilisateur connecté, sans passwordHash', async () => {
    const alice = await createUser({ name: 'Alice', email: 'alice@test.fr' });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', await authCookieFor(alice));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: {
        id: alice.id,
        name: 'Alice',
        email: 'alice@test.fr',
        createdAt: alice.createdAt.toISOString(),
      },
    });
  });

  it('IT-AUTH-16 : /me sans session valide → 401', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const forged = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${AUTH_COOKIE_NAME}=nimportequoi`);
    expect(forged.status).toBe(401);
    expect(forged.body.error.code).toBe('UNAUTHORIZED');
  });

  it('IT-AUTH-17 : logout répond 204 et supprime le cookie, même sans session', async () => {
    const res = await post('/logout');

    expect(res.status).toBe(204);
    const cookie = sessionCookie(res)!;
    expect(cookieValue(cookie)).toBe('');
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).not.toMatch(/Max-Age/);
  });

  it('IT-AUTH-18 : parcours complet : inscription → /me → déconnexion → 401 → connexion', async () => {
    const agent = request.agent(app); // conserve les cookies, comme un navigateur

    expect((await agent.post('/api/auth/register').send(valid)).status).toBe(201);
    expect((await agent.get('/api/auth/me')).body.user.email).toBe(valid.email);
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect((await agent.post('/api/auth/login').send(valid)).status).toBe(200);
    expect((await agent.get('/api/tasks')).status).toBe(200);
  });
});
