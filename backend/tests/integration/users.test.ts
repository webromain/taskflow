import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { verifyPassword } from '../../src/lib/password';
import { prisma } from '../../src/lib/prisma';
import { makeTestApp } from '../helpers/app';
import { authCookieFor } from '../helpers/auth';
import { resetDatabase } from '../helpers/db';
import { createUser } from '../helpers/factories';

const app = makeTestApp();

type User = Awaited<ReturnType<typeof createUser>>;

const patchMe = async (user: User, body: object) =>
  request(app)
    .patch('/api/users/me')
    .set('Cookie', await authCookieFor(user))
    .send(body);

const search = async (user: User, query: { search?: string }) =>
  request(app)
    .get('/api/users')
    .query(query)
    .set('Cookie', await authCookieFor(user));

const names = (res: request.Response) => res.body.map((u: { name: string }) => u.name);
const stored = (user: User) => prisma.user.findUniqueOrThrow({ where: { id: user.id } });

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('IT-USER : modification du profil (PATCH /api/users/me)', () => {
  it('IT-USER-01 : les routes /api/users exigent une session (401)', async () => {
    expect((await request(app).patch('/api/users/me').send({ name: 'X' })).status).toBe(401);
    expect((await request(app).get('/api/users?search=al')).status).toBe(401);
  });

  it('IT-USER-02 : modifie le nom et l’e-mail (normalisé) sans toucher au mot de passe', async () => {
    const alice = await createUser({ name: 'Alice', email: 'alice@test.fr' });

    const res = await patchMe(alice, { name: ' Alice Durand ', email: ' Alice.D@Test.FR ' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: {
        id: alice.id,
        name: 'Alice Durand',
        email: 'alice.d@test.fr',
        createdAt: alice.createdAt.toISOString(),
      },
    });
    expect((await stored(alice)).passwordHash).toBe(alice.passwordHash);
  });

  it('IT-USER-03 : un champ absent n’est pas modifié', async () => {
    const alice = await createUser({ name: 'Alice', email: 'alice@test.fr' });

    const res = await patchMe(alice, { name: 'Alicia' });

    expect(res.body.user).toMatchObject({ name: 'Alicia', email: 'alice@test.fr' });
  });

  it('IT-USER-04 : e-mail d’un autre compte → 409 ; son propre e-mail → 200', async () => {
    const alice = await createUser({ email: 'alice@test.fr' });
    await createUser({ email: 'bob@test.fr' });

    const res = await patchMe(alice, { email: 'BOB@test.fr' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect((await stored(alice)).email).toBe('alice@test.fr');

    expect((await patchMe(alice, { email: 'alice@test.fr' })).status).toBe(200);
  });

  it('IT-USER-05 : deux comptes prennent le même e-mail en même temps → un 200 et un 409', async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);

    const responses = await Promise.all([
      patchMe(alice, { email: 'cible@test.fr' }),
      patchMe(bob, { email: 'cible@test.fr' }),
    ]);

    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('IT-USER-06 : change le mot de passe ; seul le nouveau permet de se connecter', async () => {
    const alice = await createUser();

    const res = await patchMe(alice, {
      currentPassword: alice.password,
      newPassword: 'Nouveau123',
    });

    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2/);
    const login = (password: string) =>
      request(app).post('/api/auth/login').send({ email: alice.email, password });
    expect((await login(alice.password)).status).toBe(401);
    expect((await login('Nouveau123')).status).toBe(200);
  });

  it('IT-USER-07 : mot de passe actuel incorrect → 401 rattaché au champ, rien n’est modifié', async () => {
    const alice = await createUser({ name: 'Alice' });

    const res = await patchMe(alice, {
      name: 'Pirate',
      currentPassword: 'Mauvais123',
      newPassword: 'Nouveau123',
    });

    expect(res.status).toBe(401);
    expect(res.body.error).toEqual({
      code: 'UNAUTHORIZED',
      message: 'Mot de passe actuel incorrect',
      details: [{ field: 'currentPassword', message: 'Mot de passe actuel incorrect' }],
    });
    const after = await stored(alice);
    expect(after.name).toBe('Alice');
    expect(await verifyPassword(alice.password, after.passwordHash)).toBe(true);
  });

  it.each([
    ['nouveau mot de passe sans l’actuel', { newPassword: 'Nouveau123' }, 'currentPassword'],
    [
      'nouveau mot de passe trop faible',
      { currentPassword: 'Password123', newPassword: 'court1' },
      'newPassword',
    ],
    ['nom vide', { name: '  ' }, 'name'],
    ['nom avec un octet nul', { name: 'Al\0ice' }, 'name'],
    ['e-mail mal formé', { email: 'alice@' }, 'email'],
    ['corps vide', {}, ''],
    ['champ interdit', { name: 'Alice', passwordHash: 'x' }, ''],
  ])('IT-USER-08 : %s → 400', async (_label, body, field) => {
    const alice = await createUser();

    const res = await patchMe(alice, body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe(field);
  });
});

describe('IT-USER : recherche (GET /api/users?search=)', () => {
  it('IT-USER-09 : cherche dans le nom et l’e-mail sans tenir compte de la casse, trié par nom', async () => {
    const me = await createUser({ name: 'Zoé', email: 'zoe@test.fr' });
    await createUser({ name: 'Bob', email: 'bob.alinea@test.fr' });
    const alice = await createUser({ name: 'ALIce', email: 'a.martin@test.fr' });
    await createUser({ name: 'Chloé', email: 'chloe@test.fr' });

    const res = await search(me, { search: 'ali' });

    expect(res.status).toBe(200);
    expect(names(res)).toEqual(['ALIce', 'Bob']);
    expect(res.body[0]).toEqual({ id: alice.id, name: 'ALIce', email: 'a.martin@test.fr' });
  });

  it('IT-USER-10 : renvoie 10 utilisateurs au maximum', async () => {
    const me = await createUser({ name: 'Moi' });
    await Promise.all(Array.from({ length: 12 }, (_, i) => createUser({ name: `Equipe ${i}` })));

    expect((await search(me, { search: 'equipe' })).body).toHaveLength(10);
  });

  it('IT-USER-11 : moins de 2 caractères, absent ou octet nul → 400', async () => {
    const me = await createUser();

    for (const query of [{}, { search: 'a' }, { search: ' a ' }, { search: 'a\0b' }]) {
      const res = await search(me, query);
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].field).toBe('search');
    }
  });

  it('IT-USER-12 : % _ et \\ sont cherchés tels quels, pas comme des jokers', async () => {
    const me = await createUser({ name: 'Moi', email: 'moi@test.fr' });
    await createUser({ name: 'Remise 100%', email: 'r@test.fr' });
    await createUser({ name: 'jean_marc', email: 'jm@test.fr' });
    await createUser({ name: 'jeanXmarc', email: 'jx@test.fr' });
    await createUser({ name: 'a\\b', email: 'ab@test.fr' });

    expect(names(await search(me, { search: '%%' }))).toEqual([]);
    expect(names(await search(me, { search: '0%' }))).toEqual(['Remise 100%']);
    expect(names(await search(me, { search: 'jean_marc' }))).toEqual(['jean_marc']);
    expect(names(await search(me, { search: 'a\\b' }))).toEqual(['a\\b']);
  });

  it('IT-USER-13 : aucun résultat → liste vide', async () => {
    const res = await search(await createUser(), { search: 'introuvable' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});
