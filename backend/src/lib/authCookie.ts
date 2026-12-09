import type { CookieOptions } from 'express';
import { SESSION_DURATION_SECONDS } from './jwt';

export const AUTH_COOKIE_NAME = 'taskflow_session';

/**
 * Options du cookie de session :
 * - httpOnly : illisible en JavaScript (protège contre le vol par XSS)
 * - sameSite strict : non envoyé depuis un autre site (protège contre le CSRF)
 * - secure en production : uniquement en HTTPS
 */
export function authCookieOptions(secure: boolean): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure,
    path: '/',
    maxAge: SESSION_DURATION_SECONDS * 1000,
  };
}
