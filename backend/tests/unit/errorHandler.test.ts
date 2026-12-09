import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../../src/middlewares/errorHandler';
import { AppError } from '../../src/utils/AppError';

function appThrowing(error: unknown) {
  const app = express();
  app.use(express.json({ limit: '1kb' }));
  app.get('/boom', () => {
    throw error;
  });
  app.post('/echo', (req, res) => {
    res.json(req.body);
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  afterEach(() => vi.restoreAllMocks());

  it('convertit une AppError en réponse JSON avec son statut', async () => {
    const res = await request(appThrowing(AppError.conflict('Email déjà utilisé'))).get('/boom');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { code: 'CONFLICT', message: 'Email déjà utilisé' } });
  });

  it('inclut les détails de validation fournis par une AppError', async () => {
    const err = AppError.badRequest('Invalide', [{ field: 'title', message: 'obligatoire' }]);
    const res = await request(appThrowing(err)).get('/boom');

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ field: 'title', message: 'obligatoire' }]);
  });

  it('convertit une ZodError en 400 VALIDATION_ERROR avec le champ concerné', async () => {
    const result = z.object({ email: z.email('Email invalide') }).safeParse({ email: 'pas-un-email' });
    const res = await request(appThrowing(result.error)).get('/boom');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([{ field: 'email', message: 'Email invalide' }]);
  });

  it('renvoie 500 sans divulguer le message technique pour une erreur inattendue', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(appThrowing(new Error('mot de passe BDD: secret'))).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Une erreur interne est survenue' },
    });
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });

  it('renvoie 400 INVALID_JSON pour un corps JSON mal formé', async () => {
    const res = await request(appThrowing(null))
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send('{"title": ');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('renvoie 413 pour un corps trop volumineux', async () => {
    const res = await request(appThrowing(null))
      .post('/echo')
      .send({ data: 'x'.repeat(2000) });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('AppError', () => {
  it.each([
    [AppError.unauthorized(), 401, 'UNAUTHORIZED'],
    [AppError.forbidden(), 403, 'FORBIDDEN'],
    [AppError.notFound(), 404, 'NOT_FOUND'],
  ])('la fabrique produit le bon statut et code (%#)', (err, status, code) => {
    expect(err).toBeInstanceOf(Error);
    expect(err.status).toBe(status);
    expect(err.code).toBe(code);
  });
});
