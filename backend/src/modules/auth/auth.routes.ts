import { loginSchema, registerSchema } from '@taskflow/shared';
import { Router, type Response } from 'express';
import { AUTH_COOKIE_NAME, authCookieOptions } from '../../lib/authCookie';
import { signSessionToken } from '../../lib/jwt';
import { createLoginRateLimit } from '../../middlewares/loginRateLimit';
import { createRequireAuth, getAuthUser } from '../../middlewares/requireAuth';
import * as service from './auth.service';

/**
 * Propriétaire : Nicolas. Monté sur /api/auth (routes PUBLIQUES, sauf /me).
 * Voir docs/api.md §Auth et shared/src/schemas/auth.ts.
 */
export interface AuthRouterDeps {
  jwtSecret: string;
  secureCookies: boolean;
}

export function createAuthRouter({ jwtSecret, secureCookies }: AuthRouterDeps) {
  const router = Router();
  const cookieOptions = authCookieOptions(secureCookies);

  async function openSession(res: Response, userId: string) {
    res.cookie(AUTH_COOKIE_NAME, await signSessionToken(userId, jwtSecret), cookieOptions);
  }

  router.post('/register', async (req, res) => {
    const body = await service.registerUser(registerSchema.parse(req.body));
    await openSession(res, body.user.id);
    res.status(201).json(body);
  });

  router.post('/login', createLoginRateLimit(), async (req, res) => {
    const body = await service.authenticate(loginSchema.parse(req.body));
    await openSession(res, body.user.id);
    res.json(body);
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);
    res.status(204).end();
  });

  router.get('/me', createRequireAuth(jwtSecret), async (req, res) => {
    res.json(await service.getSessionUser(getAuthUser(req).id));
  });

  return router;
}
