import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { AUTH_COOKIE_NAME } from '../../src/lib/authCookie';
import { signSessionToken } from '../../src/lib/jwt';
import { prisma } from '../../src/lib/prisma';
import { errorHandler } from '../../src/middlewares/errorHandler';
import { createRequireAuth, getAuthUser } from '../../src/middlewares/requireAuth';
import { makeTestApp, TEST_JWT_SECRET } from '../helpers/app';
import { authCookieFor } from '../helpers/auth';
import { resetDatabase } from '../helpers/db';
import { createUser } from '../helpers/factories';

/** Mini-app : une route protégée qui renvoie l'utilisateur connecté. */
const protectedApp = express()
  .use(cookieParser())
  .get('/private', createRequireAuth(TEST_JWT_SECRET), (req, res) => {
    res.json(getAuthUser(req));
  })
  .use(errorHandler);

describe('Middleware requireAuth', () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it('IT-REQAUTH-01 : laisse passer un utilisateur connecté et expose req.user (sans données sensibles)', async () => {
    const alice = await createUser({ name: 'Alice', email: 'alice@test.fr' });

    const res = await request(protectedApp)
      .get('/private')
      .set('Cookie', await authCookieFor(alice));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: alice.id, name: 'Alice', email: 'alice@test.fr' });
  });

  it('IT-REQAUTH-02 : renvoie 401 sans cookie', async () => {
    const res = await request(protectedApp).get('/private');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('IT-REQAUTH-03 : renvoie 401 avec un jeton signé par un autre secret', async () => {
    const alice = await createUser();
    const forged = await signSessionToken(alice.id, 'un-autre-secret-de-32-caracteres-min');

    const res = await request(protectedApp)
      .get('/private')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${forged}`);

    expect(res.status).toBe(401);
  });

  it('IT-REQAUTH-04 : renvoie 401 avec un jeton expiré', async () => {
    const alice = await createUser();
    const expired = await signSessionToken(alice.id, TEST_JWT_SECRET, -60);

    const res = await request(protectedApp)
      .get('/private')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${expired}`);

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Session invalide ou expirée');
  });

  it("IT-REQAUTH-05 : renvoie 401 si l'utilisateur du jeton a été supprimé", async () => {
    const alice = await createUser();
    const cookie = await authCookieFor(alice);
    await prisma.user.delete({ where: { id: alice.id } });

    const res = await request(protectedApp).get('/private').set('Cookie', cookie);

    expect(res.status).toBe(401);
  });

  it.each(['/api/users/me', '/api/projects', '/api/tasks', '/api/dashboard'])(
    'IT-REQAUTH-06 : protège la route %s dans l’application',
    async (path) => {
      const res = await request(makeTestApp()).get(path);
      expect(res.status).toBe(401);
    },
  );
});
