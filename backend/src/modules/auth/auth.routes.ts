import { Router } from 'express';

/**
 * Propriétaire : Nicolas (Sprint 1). Monté sur /api/auth (routes PUBLIQUES).
 * Voir docs/api.md §Auth et shared/src/schemas/auth.ts.
 *
 * Briques disponibles :
 * - registerSchema / loginSchema (shared)
 * - hashPassword / verifyPassword (lib/password)
 * - signSessionToken (lib/jwt)
 * - AUTH_COOKIE_NAME + authCookieOptions(deps.secureCookies) (lib/authCookie)
 * - createRequireAuth(deps.jwtSecret) pour GET /me
 */
export interface AuthRouterDeps {
  jwtSecret: string;
  secureCookies: boolean;
}

export function createAuthRouter(_deps: AuthRouterDeps) {
  const router = Router();

  // TODO POST   /register
  // TODO POST   /login     (+ rate limit)
  // TODO POST   /logout
  // TODO GET    /me        (protégée)

  return router;
}
