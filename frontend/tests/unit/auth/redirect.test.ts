import { describe, expect, it } from 'vitest';
import { redirectTarget } from '../../../src/features/auth/redirect';

describe('UT-FRONT-AUTH : destination après connexion', () => {
  it.each(['/tasks', '/tasks?status=DONE&q=a%20b', '/projects/abc'])(
    'UT-FRONT-AUTH-01 : accepte le chemin interne %s',
    (from) => {
      expect(redirectTarget({ from })).toBe(from);
    },
  );

  it.each([
    'https://pirate.fr',
    '//pirate.fr',
    '/\\pirate.fr',
    '/\t/pirate.fr',
    '/.//pirate.fr',
    'javascript:alert(1)',
    'tasks',
    '',
    42,
    undefined,
  ])('UT-FRONT-AUTH-02 : refuse %j et renvoie à l’accueil', (from) => {
    expect(redirectTarget({ from })).toBe('/');
  });

  it('UT-FRONT-AUTH-03 : sans état de navigation, renvoie à l’accueil', () => {
    expect(redirectTarget(null)).toBe('/');
    expect(redirectTarget(undefined)).toBe('/');
  });
});
