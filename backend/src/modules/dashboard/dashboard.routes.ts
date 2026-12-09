import { Router } from 'express';

/**
 * Propriétaire : Nicolas (Sprint 3). Monté sur /api/dashboard, PROTÉGÉ par requireAuth.
 * Voir docs/api.md §Tableau de bord, shared/src/schemas/dashboard.ts.
 * Utiliser accessibleTasksWhere(userId) (../tasks/task.access) pour rester cohérent avec /api/tasks.
 */
export const dashboardRouter = Router();

// TODO GET /
