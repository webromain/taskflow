import { gzipSync } from 'node:zlib';
import request, { type Response } from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { makeTestApp } from '../helpers/app';
import { authCookieFor } from '../helpers/auth';
import { resetDatabase } from '../helpers/db';
import { createUser } from '../helpers/factories';
import { send } from './helpers';

const FRONT = 'http://localhost:5173';
const app = makeTestApp({ corsOrigin: FRONT });
let cookie: string;

beforeEach(async () => {
  await resetDatabase();
  cookie = await authCookieFor(await createUser());
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(() => prisma.$disconnect());

describe('SEC : en-têtes HTTP', () => {
  it('SEC-24 : en-têtes helmet présents sur toutes les réponses, erreurs comprises ; pas de X-Powered-By', async () => {
    const responses: [number, Response][] = [
      [200, await send(app, 'get', '/api/tasks', cookie)],
      [400, await send(app, 'post', '/api/tasks', cookie, {})],
      [401, await send(app, 'get', '/api/tasks')],
      [404, await send(app, 'get', '/api/inconnue')],
      [413, await send(app, 'post', '/api/tasks', cookie, { title: 'x'.repeat(200_000) })],
    ];
    for (const [status, res] of responses) {
      expect(res.status).toBe(status);
      const csp = res.headers['content-security-policy'];
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("object-src 'none'");
      expect(csp).toContain("frame-ancestors 'self'");
      expect(res.headers).toMatchObject({
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'SAMEORIGIN',
        'referrer-policy': 'no-referrer',
        'strict-transport-security': expect.stringMatching(/^max-age=\d{8,}/),
      });
      expect(res.headers).not.toHaveProperty('x-powered-by');
    }
  });

  it('SEC-25 : CORS : seul le front est autorisé, y compris pour les requêtes préliminaires', async () => {
    const origins = [
      'http://evil.example',
      'null',
      'http://localhost:5173.evil.example',
      'https://localhost:5173',
      'http://localhost:5174',
      FRONT,
    ];
    for (const origin of origins) {
      const simple = await send(app, 'get', '/api/tasks', cookie).set('Origin', origin);
      const preflight = await request(app)
        .options('/api/tasks')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'POST');
      for (const res of [simple, preflight]) {
        // Toujours l'origine du front, jamais « * » ni l'origine reçue : le navigateur bloque les autres.
        expect(res.headers['access-control-allow-origin'], origin).toBe(FRONT);
        expect(res.headers['access-control-allow-credentials']).toBe('true');
      }
    }
  });

  it('SEC-26 : CSRF : un formulaire HTML d’un autre site ne peut rien créer, même avec le cookie', async () => {
    // Types envoyés sans requête préliminaire : seul le JSON est lu, le corps est donc ignoré.
    for (const [type, body] of [
      ['application/x-www-form-urlencoded', 'title=CSRF'],
      ['text/plain', '{"title":"CSRF"}'],
    ]) {
      const res = await request(app)
        .post('/api/tasks')
        .set('Cookie', cookie)
        .set('Origin', 'http://evil.example')
        .type(type!)
        .send(body);
      expect(res.status, type).toBe(400);
    }
    expect(await prisma.task.count()).toBe(0);
    // Témoin : le même contenu en JSON crée bien la tâche.
    expect((await send(app, 'post', '/api/tasks', cookie, { title: 'CSRF' })).status).toBe(201);
  });
});

describe('SEC : robustesse', () => {
  it('SEC-27 : corps limité à 100 ko, même compressé ou sans session', async () => {
    const limit = 100 * 1024;
    const bodyOf = (size: number) => `{"title":"${'x'.repeat(size - 12)}"}`;
    const post = (body: string) =>
      request(app).post('/api/tasks').set('Cookie', cookie).type('json').send(body);

    // Exactement 100 ko : le corps est lu, puis refusé parce que le titre est trop long.
    expect(bodyOf(limit)).toHaveLength(limit);
    const atLimit = await post(bodyOf(limit));
    expect(atLimit.status).toBe(400);
    expect(atLimit.body.error.code).toBe('VALIDATION_ERROR');

    const tooLarge = {
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Le corps de la requête est trop volumineux' },
    };
    const above = await post(bodyOf(limit + 1));
    expect(above.status).toBe(413);
    expect(above.body).toEqual(tooLarge);
    const anonymous = await send(app, 'post', '/api/auth/login', undefined, {
      email: 'x'.repeat(limit),
    });
    expect(anonymous.status).toBe(413);

    // « Bombe » : 10 Mo de texte tiennent dans 10 ko compressés.
    const bomb = gzipSync(bodyOf(10 * 1024 * 1024));
    expect(bomb.length).toBeLessThan(limit);
    const res = await request(app)
      .post('/api/tasks')
      .set('Cookie', cookie)
      .set('Content-Encoding', 'gzip')
      .type('json')
      .serialize((data) => data as unknown as string)
      .send(bomb);
    expect(res.status).toBe(413);
    expect(res.body).toEqual(tooLarge);
  });

  it('SEC-28 : une erreur interne répond 500 sans aucun détail technique', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    // Vraie erreur Prisma : son message contient la requête et des chemins de fichiers.
    const failure = await prisma.$queryRaw`SELECT * FROM "TableAbsente"`.catch((e: Error) => e);
    expect((failure as Error).message).toMatch(/TableAbsente/);
    vi.spyOn(prisma, '$transaction').mockRejectedValue(failure);

    for (const path of ['/api/tasks', '/api/dashboard']) {
      const res = await send(app, 'get', path, cookie);
      expect(res.status, path).toBe(500);
      expect(res.body, path).toEqual({
        error: { code: 'INTERNAL_ERROR', message: 'Une erreur interne est survenue' },
      });
      expect(JSON.stringify(res.headers)).not.toMatch(/prisma|TableAbsente|node_modules/i);
    }
    expect(log).toHaveBeenCalledWith(failure); // le détail reste disponible côté serveur
  });
});
