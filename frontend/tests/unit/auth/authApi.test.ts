import { describe, expect, it, vi } from 'vitest';
import { getSession } from '../../../src/api/auth';
import { ApiError } from '../../../src/api/client';
import { createQueryClient } from '../../../src/api/queryClient';
import { jsonResponse } from '../../utils';
import { alice, apiError, session, unauthorized } from './helpers';

describe('UT-FRONT-AUTH : appels de session', () => {
  it('UT-FRONT-AUTH-04 : getSession renvoie la session, ou null si non connecté (401)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse(session(alice))));
    await expect(getSession()).resolves.toEqual({ user: alice });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(unauthorized()));
    await expect(getSession()).resolves.toBeNull();
  });

  it('UT-FRONT-AUTH-05 : une panne n’est pas prise pour une absence de session', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')));
    await expect(getSession()).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(apiError(500, 'INTERNAL_ERROR', 'x')));
    await expect(getSession()).rejects.toMatchObject({ status: 500 });
  });

  it('UT-FRONT-AUTH-06 : une erreur 4xx n’est pas réessayée, une panne l’est une fois', () => {
    const retry = createQueryClient().getDefaultOptions().queries!.retry as (
      count: number,
      error: Error,
    ) => boolean;
    expect(retry(0, new ApiError(401, 'UNAUTHORIZED', ''))).toBe(false);
    expect(retry(0, new ApiError(404, 'NOT_FOUND', ''))).toBe(false);
    expect(retry(0, new ApiError(500, 'INTERNAL_ERROR', ''))).toBe(true);
    expect(retry(0, new ApiError(0, 'NETWORK_ERROR', ''))).toBe(true);
    expect(retry(1, new ApiError(0, 'NETWORK_ERROR', ''))).toBe(false);
  });
});
