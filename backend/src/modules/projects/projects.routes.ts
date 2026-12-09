import { Router } from 'express';

/**
 * Propriétaire : Nicolas (Sprint 2). Monté sur /api/projects, PROTÉGÉ par requireAuth.
 * Voir docs/api.md §Projets et §Membres, shared/src/schemas/project.ts.
 */
export const projectsRouter = Router();

// TODO GET    /
// TODO POST   /                       (le créateur devient ADMIN)
// TODO GET    /:id
// TODO PATCH  /:id                    (ADMIN)
// TODO DELETE /:id                    (ADMIN)
// TODO GET    /:id/members
// TODO POST   /:id/members            (ADMIN)
// TODO PATCH  /:id/members/:userId    (ADMIN, pas le dernier admin)
// TODO DELETE /:id/members/:userId    (ADMIN, pas le dernier admin)
