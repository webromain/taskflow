import { Router } from 'express';

/**
 * Propriétaire : Nicolas (Sprint 1). Monté sur /api/users, PROTÉGÉ par requireAuth.
 * Voir docs/api.md §Utilisateurs. Utilisateur connecté : getAuthUser(req).
 */
export const usersRouter = Router();

// TODO PATCH /me              (updateProfileSchema)
// TODO GET   /?search=...     (recherche pour inviter un membre)
