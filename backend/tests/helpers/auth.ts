import { AUTH_COOKIE_NAME } from '../../src/lib/authCookie';
import { signSessionToken } from '../../src/lib/jwt';
import { TEST_JWT_SECRET } from './app';

/**
 * Renvoie l'en-tête Cookie d'un utilisateur connecté, sans passer par /auth/login.
 * Usage : request(app).get('/api/tasks').set('Cookie', await authCookieFor(user))
 */
export async function authCookieFor(user: { id: string }): Promise<string> {
  const token = await signSessionToken(user.id, TEST_JWT_SECRET);
  return `${AUTH_COOKIE_NAME}=${token}`;
}
