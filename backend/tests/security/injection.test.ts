import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { makeTestApp } from '../helpers/app';
import { authCookieFor } from '../helpers/auth';
import { resetDatabase } from '../helpers/db';
import { createTask } from '../helpers/factories';
import { createScene, type Method, send, sessionCookie, snapshot, type TestApp } from './helpers';

let app: TestApp;
let scene: Awaited<ReturnType<typeof createScene>>;
let cookie: string; // session d'Alice

beforeEach(async () => {
  await resetDatabase();
  app = makeTestApp();
  scene = await createScene();
  cookie = await authCookieFor(scene.alice);
});
afterAll(() => prisma.$disconnect());

const SQL_PAYLOADS = [
  "'",
  "' OR '1'='1",
  "' OR 1=1 --",
  '\'; DROP TABLE "Task"; --',
  '\') UNION SELECT "passwordHash" FROM "User" --',
];

describe('SEC : injection SQL', () => {
  it('SEC-17 : connexion : aucune injection dans l’e-mail ou le mot de passe n’ouvre de session', async () => {
    const before = await snapshot();
    const attempts: [unknown, unknown, number][] = [
      ...SQL_PAYLOADS.map((p): [unknown, unknown, number] => [`alice@test.fr${p}`, 'x', 400]),
      // L'apostrophe est permise dans un e-mail : celui-ci atteint vraiment la base.
      ["x'or'1'or'x@test.fr", 'x', 401],
      ...SQL_PAYLOADS.slice(0, 4).map((p): [unknown, unknown, number] => ['alice@test.fr', p, 401]),
      // Opérateurs de requête à la place d'un texte.
      [{ contains: '@' }, 'x', 400],
      ['alice@test.fr', { not: '' }, 400],
    ];
    for (const [email, password, status] of attempts) {
      const res = await send(app, 'post', '/api/auth/login', undefined, { email, password });
      expect(res.status, JSON.stringify([email, password])).toBe(status);
      expect(sessionCookie(res)).toBeUndefined();
    }
    expect(await snapshot()).toEqual(before);
  });

  it('SEC-18 : recherches et identifiants : le texte injecté est cherché tel quel', async () => {
    const { mallory, project } = scene;
    await createTask(mallory, { title: 'Tâche de Mallory' });
    const before = await snapshot();

    for (const payload of SQL_PAYLOADS) {
      const text = encodeURIComponent(payload);
      const tasks = await send(app, 'get', `/api/tasks?q=${text}`, cookie);
      expect(tasks.status, payload).toBe(200);
      expect(tasks.body.total, payload).toBe(0);

      const users = await send(app, 'get', `/api/users?search=${text}`, cookie);
      expect(users.status, payload).toBe(payload.length < 2 ? 400 : 200);
      if (users.status === 200) expect(users.body, payload).toEqual([]);

      for (const [method, url, body] of [
        ['get', `/api/tasks/${text}`, undefined],
        ['get', `/api/projects/${text}`, undefined],
        // Seule requête SQL écrite à la main dans l'API : le verrou du projet.
        ['patch', `/api/projects/${text}`, { name: 'X' }],
        ['delete', `/api/projects/${project.id}/members/${text}`, undefined],
      ] as [Method, string, object | undefined][]) {
        expect((await send(app, method, url, cookie, body)).status, `${method} ${url}`).toBe(404);
      }
    }
    expect(await snapshot()).toEqual(before);

    // Preuve que le texte est bien une donnée : une tâche dont c'est le titre est retrouvée, seule.
    await createTask(scene.alice, { title: `Note ${SQL_PAYLOADS[3]}` });
    const found = await send(
      app,
      'get',
      `/api/tasks?q=${encodeURIComponent(SQL_PAYLOADS[3]!)}`,
      cookie,
    );
    expect(found.body.total).toBe(1);
  });
});

describe('SEC : XSS stocké', () => {
  const XSS = '<script>alert(1)</script><img src=x onerror=alert(1)>';

  it('SEC-19 : l’API renvoie le contenu tel quel, en JSON que le navigateur n’interprète pas', async () => {
    const { project } = scene;
    const html = { Accept: 'text/html' }; // comme si la victime ouvrait l'adresse dans un onglet
    const task = await send(app, 'post', '/api/tasks', cookie, { title: XSS, description: XSS });
    expect(task.status).toBe(201);
    await send(app, 'patch', `/api/projects/${project.id}`, cookie, { name: XSS }).expect(200);
    await send(app, 'patch', '/api/users/me', cookie, { name: XSS.slice(0, 25) }).expect(200);

    const responses = [
      await send(app, 'get', `/api/tasks/${task.body.id}`, cookie).set(html),
      await send(app, 'get', `/api/projects/${project.id}`, cookie).set(html),
      await send(app, 'get', '/api/auth/me', cookie).set(html),
      await request(app)
        .get(`/api/${encodeURI(XSS)}`)
        .set(html), // URL reprise dans l'erreur 404
    ];
    expect(responses[0]!.body).toMatchObject({ title: XSS, description: XSS });
    expect(responses[1]!.body.name).toBe(XSS);
    expect(responses[2]!.body.user.name).toBe('<script>alert(1)</script>');
    expect(responses[3]!.status).toBe(404);
    for (const res of responses) {
      expect(res.headers['content-type']).toBe('application/json; charset=utf-8');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['content-security-policy']).toMatch(/script-src 'self'(;|$)/);
    }
  });

  it('SEC-20 : le front n’insère jamais de HTML brut (React échappe tout le reste)', () => {
    const src = path.resolve(import.meta.dirname, '../../../frontend/src');
    const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) =>
      /\.tsx?$/.test(f),
    );
    expect(files.length).toBeGreaterThan(20); // le dossier est bien celui du front

    const forbidden =
      /dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|javascript:/;
    const offenders = files.filter((f) => forbidden.test(readFileSync(path.join(src, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('SEC : requêtes mal formées', () => {
  it('SEC-21 : un octet nul dans l’URL, la query ou le corps → 400, jamais 500', async () => {
    const { project, personalTask } = scene;
    const before = await snapshot();
    const attacks: [Method, string, unknown, string][] = [
      ['get', '/api/tasks/a%00b', undefined, 'url'],
      ['patch', '/api/tasks/%00', { title: 'X' }, 'url'],
      ['get', '/api/projects/%00', undefined, 'url'],
      ['patch', '/api/projects/%00', { name: 'X' }, 'url'],
      ['delete', `/api/projects/${project.id}/members/%00`, undefined, 'url'],
      ['get', '/api/tasks?q=a%00b', undefined, 'q'],
      ['get', '/api/tasks?projectId=%00', undefined, 'projectId'],
      ['get', '/api/tasks?assigneeId=%00', undefined, 'assigneeId'],
      ['get', '/api/tasks?q=a&q=%00', undefined, 'q'],
      ['get', '/api/tasks?q%00=a', undefined, 'q'],
      ['get', '/api/users?search=al%00', undefined, 'search'],
      ['post', '/api/tasks', { title: 'a\0b' }, 'title'],
      ['post', '/api/tasks', { title: 'X', description: '\0' }, 'description'],
      ['patch', `/api/tasks/${personalTask.id}`, { assigneeId: '\0' }, 'assigneeId'],
      ['post', '/api/projects', { name: 'a\0b' }, 'name'],
      ['patch', `/api/projects/${project.id}`, { description: 'a\0' }, 'description'],
      ['post', '/api/tasks', { title: 'X', 'a\0b': 1 }, 'ab'],
      ['post', '/api/tasks', { title: ['X', ['\0']] }, 'title'],
      ['post', '/api/tasks', { title: { a: [{ '\0': 1 }] } }, 'title'],
      ['post', '/api/auth/login', { email: 'alice@test.fr', password: 'a\0' }, 'password'],
    ];
    for (const [method, url, body, field] of attacks) {
      const res = await send(app, method, url, cookie, body);
      const label = `${method} ${url} ${JSON.stringify(body)}`;
      expect(res.status, label).toBe(400);
      expect(res.body, label).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Données invalides',
          details: [{ field, message: 'Caractère interdit (octet nul)' }],
        },
      });
    }
    expect(await snapshot()).toEqual(before);
  });

  it('SEC-22 : le contrôle ne bloque pas les textes légitimes et résiste à une imbrication extrême', async () => {
    // « %2500 » est le texte « %00 » : aucun octet nul.
    const found = await send(app, 'get', '/api/tasks?q=%2500', cookie);
    expect(found.status).toBe(200);
    const title = 'Texte \\0 %00 \\u0000 é 🔒\tfin';
    const created = await send(app, 'post', '/api/tasks', cookie, { title });
    expect(created.status).toBe(201);
    expect(created.body.title).toBe(title);

    // 45 000 tableaux imbriqués (90 ko) : un parcours récursif déborderait la pile d'appels.
    const depth = 45_000;
    for (const [core, message] of [
      ['1', 'Le titre est obligatoire'],
      ['"\\u0000"', 'Caractère interdit (octet nul)'],
    ]) {
      const res = await request(app)
        .post('/api/tasks')
        .set('Cookie', cookie)
        .type('json')
        .send(`{"title":${'['.repeat(depth)}${core}${']'.repeat(depth)}}`);
      expect(res.status).toBe(400);
      expect(res.body.error.details).toEqual([{ field: 'title', message }]);
    }
  });

  it('SEC-23 : une URL mal encodée → 400, jamais 500', async () => {
    const { project } = scene;
    for (const [method, url] of [
      ['get', '/api/tasks/%zz'],
      ['get', '/api/tasks/%'],
      ['delete', '/api/tasks/%C0%80'], // octet nul en UTF-8 « trop long »
      ['get', '/api/projects/%E0%A4%A'],
      ['delete', `/api/projects/${project.id}/members/%zz`],
    ] as [Method, string][]) {
      const res = await send(app, method, url, cookie);
      expect(res.status, url).toBe(400);
      expect(res.body, url).toEqual({ error: { code: 'BAD_REQUEST', message: 'URL mal encodée' } });
    }
    // Dans la query, un « % » isolé n'est pas une erreur : il est cherché tel quel.
    expect((await send(app, 'get', '/api/tasks?q=100%', cookie)).status).toBe(200);
  });
});
