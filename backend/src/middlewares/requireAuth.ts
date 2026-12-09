import type { Request, RequestHandler } from 'express';
import type { UserSummary } from '@taskflow/shared';
import { AUTH_COOKIE_NAME } from '../lib/authCookie';
import { verifySessionToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { AppError } from '../utils/AppError';

/**
 * Protège une route : exige un cookie de session valide ET un utilisateur toujours existant.
 * Renseigne req.user = { id, name, email }. Sinon : 401 UNAUTHORIZED.
 */
export function createRequireAuth(jwtSecret: string): RequestHandler {
  return async (req, _res, next) => {
    const token: unknown = req.cookies?.[AUTH_COOKIE_NAME];
    if (typeof token !== 'string' || token === '') {
      throw AppError.unauthorized();
    }

    const userId = await verifySessionToken(token, jwtSecret);
    if (!userId) {
      throw AppError.unauthorized('Session invalide ou expirée');
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true },
    });
    if (!user) {
      throw AppError.unauthorized('Session invalide ou expirée');
    }

    req.user = user;
    next();
  };
}

/** À utiliser dans les contrôleurs des routes protégées : renvoie l'utilisateur connecté. */
export function getAuthUser(req: Request): UserSummary {
  if (!req.user) throw AppError.unauthorized();
  return req.user;
}
