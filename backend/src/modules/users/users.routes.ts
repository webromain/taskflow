import { updateProfileSchema } from '@taskflow/shared';
import { Router } from 'express';
import { getAuthUser } from '../../middlewares/requireAuth';
import { userSearchQuerySchema } from './user.rules';
import * as service from './user.service';

/**
 * Propriétaire : Nicolas. Monté sur /api/users, PROTÉGÉ par requireAuth.
 * Voir docs/api.md §Utilisateurs et shared/src/schemas/auth.ts.
 */
export const usersRouter = Router();

usersRouter.patch('/me', async (req, res) => {
  const input = updateProfileSchema.parse(req.body);
  res.json(await service.updateProfile(getAuthUser(req).id, input));
});

usersRouter.get('/', async (req, res) => {
  const { search } = userSearchQuerySchema.parse(req.query);
  res.json(await service.searchUsers(search));
});
