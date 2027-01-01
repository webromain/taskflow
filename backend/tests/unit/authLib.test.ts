import { describe, expect, it } from 'vitest';
import { authCookieOptions } from '../../src/lib/authCookie';
import { signSessionToken, verifySessionToken } from '../../src/lib/jwt';
import { hashPassword, verifyPassword } from '../../src/lib/password';
import { fromDateOnly, toDateOnly } from '../../src/utils/serialize';

const SECRET = 's'.repeat(32);

describe('JWT de session', () => {
  it("UT-AUTHLIB-01 : renvoie l'id utilisateur pour un jeton valide", async () => {
    const token = await signSessionToken('user-1', SECRET);
    await expect(verifySessionToken(token, SECRET)).resolves.toBe('user-1');
  });

  it('UT-AUTHLIB-02 : refuse un jeton signé avec un autre secret', async () => {
    const token = await signSessionToken('user-1', 'autre-secret'.repeat(3));
    await expect(verifySessionToken(token, SECRET)).resolves.toBeNull();
  });

  it('UT-AUTHLIB-03 : refuse un jeton expiré', async () => {
    const token = await signSessionToken('user-1', SECRET, -10);
    await expect(verifySessionToken(token, SECRET)).resolves.toBeNull();
  });

  it('UT-AUTHLIB-04 : refuse un jeton dont le contenu a été modifié', async () => {
    const [header, , signature] = (await signSessionToken('user-1', SECRET)).split('.');
    const forgedPayload = Buffer.from(JSON.stringify({ sub: 'admin' })).toString('base64url');
    await expect(
      verifySessionToken(`${header}.${forgedPayload}.${signature}`, SECRET),
    ).resolves.toBeNull();
  });

  it('UT-AUTHLIB-05 : refuse une chaîne qui n’est pas un JWT', async () => {
    await expect(verifySessionToken('pas-un-jwt', SECRET)).resolves.toBeNull();
  });
});

describe('Mots de passe', () => {
  it('UT-AUTHLIB-06 : ne stocke jamais le mot de passe en clair et vérifie correctement', async () => {
    const hash = await hashPassword('Password123', 4);
    expect(hash).not.toContain('Password123');
    expect(hash).toMatch(/^\$2[aby]\$04\$/);
    await expect(verifyPassword('Password123', hash)).resolves.toBe(true);
    await expect(verifyPassword('password123', hash)).resolves.toBe(false);
  });
});

describe('Cookie de session', () => {
  it('UT-AUTHLIB-07 : est httpOnly et sameSite strict, secure seulement si demandé', () => {
    expect(authCookieOptions(false)).toMatchObject({
      httpOnly: true,
      sameSite: 'strict',
      secure: false,
    });
    expect(authCookieOptions(true).secure).toBe(true);
  });
});

describe('Dates sans heure', () => {
  it('UT-AUTHLIB-08 : convertit AAAA-MM-JJ ↔ Date sans décalage de fuseau', () => {
    const date = fromDateOnly('2026-12-31');
    expect(date.toISOString()).toBe('2026-12-31T00:00:00.000Z');
    expect(toDateOnly(date)).toBe('2026-12-31');
  });

  it('UT-AUTHLIB-09 : conserve null et undefined', () => {
    expect(fromDateOnly(null)).toBeNull();
    expect(fromDateOnly(undefined)).toBeUndefined();
    expect(toDateOnly(null)).toBeNull();
  });
});
