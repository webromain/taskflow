import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorHandler } from '../../src/middlewares/errorHandler';
import {
  createLoginRateLimit,
  LOGIN_MAX_FAILURES,
  LOGIN_WINDOW_MS,
} from '../../src/middlewares/loginRateLimit';

/** Mini-app : le corps de la requête décide du statut répondu et de l'adresse IP simulée. */
function makeApp() {
  return express()
    .use(express.json())
    .use((req, _res, next) => {
      if (req.body.ip) Object.defineProperty(req, 'ip', { value: req.body.ip });
      next();
    })
    .post('/login', createLoginRateLimit(), (req, res) => {
      res.status(req.body.status ?? 401).json({});
    })
    .use(errorHandler);
}

type App = ReturnType<typeof makeApp>;

const attempt = (app: App, body: object = {}) =>
  request(app)
    .post('/login')
    .send({ email: 'alice@test.fr', ...body });

async function fail(app: App, times: number, body: object = {}) {
  for (let i = 0; i < times; i++) expect((await attempt(app, body)).status).toBe(401);
}

afterEach(() => {
  vi.useRealTimers();
});

describe('UT-AUTH : limite de tentatives de connexion', () => {
  it('UT-AUTH-23 : laisse passer 5 échecs puis répond 429 au format standard', async () => {
    const app = makeApp();
    await fail(app, LOGIN_MAX_FAILURES);

    const res = await attempt(app);
    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Trop de tentatives de connexion. Réessayez dans une minute.',
      },
    });
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(res.headers['retry-after'])).toBeLessThanOrEqual(60);
  });

  it('UT-AUTH-24 : ne compte ni les connexions réussies ni les requêtes invalides', async () => {
    const app = makeApp();
    for (const status of [200, 200, 200, 200, 200, 200, 400, 400, 500]) {
      expect((await attempt(app, { status })).status).toBe(status);
    }
    await fail(app, LOGIN_MAX_FAILURES);
    expect((await attempt(app)).status).toBe(429);
  });

  it('UT-AUTH-25 : une fois bloqué, même un mot de passe correct est refusé', async () => {
    const app = makeApp();
    await fail(app, LOGIN_MAX_FAILURES);
    expect((await attempt(app, { status: 200 })).status).toBe(429);
  });

  it('UT-AUTH-26 : la casse et les espaces de l’e-mail ne contournent pas la limite', async () => {
    const app = makeApp();
    await fail(app, LOGIN_MAX_FAILURES);
    expect((await attempt(app, { email: '  ALICE@Test.FR ' })).status).toBe(429);
  });

  it('UT-AUTH-27 : un autre e-mail ou une autre IP a son propre compteur', async () => {
    const app = makeApp();
    await fail(app, LOGIN_MAX_FAILURES);
    expect((await attempt(app, { email: 'bob@test.fr' })).status).toBe(401);
    expect((await attempt(app, { ip: '203.0.113.7' })).status).toBe(401);
  });

  it('UT-AUTH-28 : les adresses IPv6 d’un même réseau /56 partagent le compteur', async () => {
    const app = makeApp();
    await fail(app, LOGIN_MAX_FAILURES, { ip: '2001:db8:1:100::1' });
    expect((await attempt(app, { ip: '2001:db8:1:1ff::abcd' })).status).toBe(429);
    expect((await attempt(app, { ip: '2001:db8:1:200::1' })).status).toBe(401);
  });

  it('UT-AUTH-29 : des tentatives simultanées ne contournent pas la limite', async () => {
    const app = makeApp();
    const responses = await Promise.all(Array.from({ length: 20 }, () => attempt(app)));
    const count = (status: number) => responses.filter((r) => r.status === status).length;
    expect(count(401)).toBe(LOGIN_MAX_FAILURES);
    expect(count(429)).toBe(20 - LOGIN_MAX_FAILURES);
  });

  it('UT-AUTH-30 : le compteur repart de zéro après une minute', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const app = makeApp();
    await fail(app, LOGIN_MAX_FAILURES);

    vi.setSystemTime(Date.now() + LOGIN_WINDOW_MS - 1000);
    expect((await attempt(app)).status).toBe(429);
    vi.setSystemTime(Date.now() + 1000);
    expect((await attempt(app)).status).toBe(401);
  });

  it('UT-AUTH-31 : un e-mail absent ou mal formé n’est pas compté', async () => {
    const app = makeApp();
    for (const email of [undefined, null, 42, 'pas-un-email']) {
      for (let i = 0; i <= LOGIN_MAX_FAILURES; i++) {
        expect((await attempt(app, { email, status: 400 })).status).toBe(400);
      }
    }
  });

  it('UT-AUTH-32 : chaque instance a son propre compteur', async () => {
    await fail(makeApp(), LOGIN_MAX_FAILURES);
    expect((await attempt(makeApp())).status).toBe(401);
  });
});
