import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { makeTestApp } from '../helpers/app';

const makeApp = (checkDb: () => Promise<boolean>) => makeTestApp({ checkDb });

describe('GET /api/health (base simulée)', () => {
  it('UT-APP-01 : renvoie 200 et status "ok" quand la base répond', async () => {
    const res = await request(makeApp(async () => true)).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
    expect(new Date(res.body.timestamp).toString()).not.toBe('Invalid Date');
  });

  it('UT-APP-02 : renvoie 503 et status "degraded" quand la base renvoie false', async () => {
    const res = await request(makeApp(async () => false)).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: 'degraded', db: 'down' });
  });

  it('UT-APP-03 : renvoie 503 quand la vérification de la base lève une exception', async () => {
    const res = await request(
      makeApp(async () => {
        throw new Error('connexion refusée');
      }),
    ).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body.db).toBe('down');
  });
});

describe('Configuration HTTP de base', () => {
  const app = makeApp(async () => true);

  it('UT-APP-04 : renvoie une erreur 404 JSON au format standard pour une route inconnue', async () => {
    const res = await request(app).get('/api/nexiste-pas');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route introuvable : GET /api/nexiste-pas' },
    });
  });

  it('UT-APP-05 : ajoute les en-têtes de sécurité (helmet) et masque X-Powered-By', async () => {
    const res = await request(app).get('/api/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it("UT-APP-06 : autorise l'origine du front avec les cookies (CORS)", async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it("UT-APP-07 : n'autorise pas une origine étrangère (CORS)", async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://evil.example');

    expect(res.headers['access-control-allow-origin']).not.toBe('http://evil.example');
  });
});
