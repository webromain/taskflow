import { Router } from 'express';
import { getAuthUser } from '../../middlewares/requireAuth';
import { getDashboard } from './dashboard.service';

/**
 * Propriétaire : Nicolas. Monté sur /api/dashboard, PROTÉGÉ par requireAuth.
 * Voir docs/api.md §Tableau de bord et shared/src/schemas/dashboard.ts.
 */
export const dashboardRouter = Router();

dashboardRouter.get('/', async (req, res) => {
  res.json(await getDashboard(getAuthUser(req).id));
});
