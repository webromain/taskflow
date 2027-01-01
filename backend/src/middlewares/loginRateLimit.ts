import { emailSchema } from '@taskflow/shared';
import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError';

/** Nombre d'échecs de connexion autorisés par fenêtre : la tentative suivante est refusée (429). */
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 60_000;

/** E-mail normalisé de la tentative, ou null s'il est absent ou mal formé. */
function attemptedEmail(req: Request): string | null {
  const result = emailSchema.safeParse(req.body?.email);
  return result.success ? result.data : null;
}

/**
 * Limite les tentatives de connexion ratées (POST /api/auth/login).
 *
 * - Clé = IP + e-mail normalisé : derrière le proxy du front, tous les utilisateurs partagent la
 *   même IP ; l'IP seule bloquerait tout le monde. ipKeyGenerator regroupe les adresses IPv6
 *   d'un même réseau (/56), sinon il suffirait d'en changer pour contourner la limite.
 * - La tentative est comptée AVANT la vérification du mot de passe, puis décomptée si la réponse
 *   n'est pas un 401 : des requêtes lancées en parallèle ne contournent donc pas la limite.
 * - Le compteur vit en mémoire et appartient à cette instance (une par createApp).
 */
export function createLoginRateLimit() {
  return rateLimit({
    windowMs: LOGIN_WINDOW_MS,
    limit: LOGIN_MAX_FAILURES,
    // E-mail invalide : la route répondra 400, il n'y a rien à compter.
    skip: (req) => attemptedEmail(req) === null,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}|${attemptedEmail(req)}`,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (_req, res) => res.statusCode !== 401,
    standardHeaders: 'draft-7', // RateLimit-* et Retry-After
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(
        new AppError(
          429,
          'TOO_MANY_REQUESTS',
          'Trop de tentatives de connexion. Réessayez dans une minute.',
        ),
      );
    },
  });
}
