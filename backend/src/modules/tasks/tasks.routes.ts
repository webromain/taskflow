import { Router } from 'express';

/**
 * Propriétaire : Romain (Sprints 1-2). Monté sur /api/tasks, PROTÉGÉ par requireAuth.
 * Voir docs/api.md §Tâches, shared/src/schemas/task.ts.
 *
 * Briques disponibles :
 * - getAuthUser(req) (middlewares/requireAuth)
 * - accessibleTasksWhere(userId) (./task.access) : périmètre de visibilité
 * - isProjectMember / isProjectAdmin (../projects/project.policy)
 * - toDateOnly / fromDateOnly (utils/serialize)
 */
export const tasksRouter = Router();

// TODO GET    /        (filtres taskQuerySchema, combinés en ET)
// TODO POST   /
// TODO GET    /:id
// TODO PATCH  /:id
// TODO DELETE /:id
