import { describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../src/api/client';
import { jsonResponse } from '../utils';

describe('apiFetch', () => {
  it('UT-FRONT-CLIENT-01 : renvoie le corps JSON et envoie les cookies', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: '1' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/tasks/1')).resolves.toEqual({ id: '1' });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/tasks/1',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('UT-FRONT-CLIENT-02 : renvoie undefined pour une réponse 204', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

    await expect(apiFetch('/tasks/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('UT-FRONT-CLIENT-03 : transforme une erreur API standard en ApiError avec code, message et détails', async () => {
    const body = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Données invalides',
        details: [{ field: 'title', message: 'Obligatoire' }],
      },
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(body, 400)));

    const error = await apiFetch('/tasks').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Données invalides',
      details: [{ field: 'title', message: 'Obligatoire' }],
    });
  });

  it("UT-FRONT-CLIENT-04 : produit une erreur générique si le corps d'erreur n'est pas au format attendu", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html>502</html>', { status: 502 })),
    );

    await expect(apiFetch('/tasks')).rejects.toMatchObject({ status: 502, code: 'UNKNOWN_ERROR' });
  });

  it('UT-FRONT-CLIENT-05 : produit une erreur réseau explicite si le serveur est injoignable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(apiFetch('/tasks')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});
