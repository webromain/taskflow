import { describe, expect, it, vi } from 'vitest';
import { getHealth } from '../../src/api/health';
import { jsonResponse } from '../utils';

const timestamp = '2026-12-09T10:00:00.000Z';

describe('getHealth', () => {
  it('UT-FRONT-HEALTH-01 : renvoie l’état de l’API quand /api/health répond 200', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ status: 'ok', db: 'up', timestamp })),
    );

    await expect(getHealth()).resolves.toMatchObject({ status: 'ok', db: 'up' });
    expect(fetch).toHaveBeenCalledWith('/api/health');
  });

  it('UT-FRONT-HEALTH-02 : ne lève pas d’erreur quand la base est indisponible (503)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ status: 'degraded', db: 'down', timestamp }, 503)),
    );

    await expect(getHealth()).resolves.toMatchObject({ status: 'degraded', db: 'down' });
  });

  it('UT-FRONT-HEALTH-03 : lève une erreur si le réseau échoue ou si la réponse ne respecte pas le contrat', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(getHealth()).rejects.toThrow('Failed to fetch');

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ foo: 'bar' })));
    await expect(getHealth()).rejects.toThrow();
  });
});
