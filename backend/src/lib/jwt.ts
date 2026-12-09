import { jwtVerify, SignJWT } from 'jose';

export const SESSION_DURATION_SECONDS = 7 * 24 * 60 * 60; // 7 jours

const encode = (secret: string) => new TextEncoder().encode(secret);

/** Crée un JWT signé (HS256) dont le sujet est l'id de l'utilisateur. */
export async function signSessionToken(
  userId: string,
  secret: string,
  expiresInSeconds = SESSION_DURATION_SECONDS,
): Promise<string> {
  return new SignJWT()
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresInSeconds)
    .sign(encode(secret));
}

/**
 * Vérifie la signature et l'expiration du JWT.
 * Renvoie l'id de l'utilisateur, ou null si le jeton est invalide.
 */
export async function verifySessionToken(token: string, secret: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, encode(secret), { algorithms: ['HS256'] });
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}
