import { createTaskSchema, taskQuerySchema, updateTaskSchema } from '@taskflow/shared';
import { Router } from 'express';
import { getAuthUser } from '../../middlewares/requireAuth';
import * as service from './task.service';

/**
 * Propriétaire : Romain. Monté sur /api/tasks, PROTÉGÉ par requireAuth.
 * Voir docs/api.md §Tâches et shared/src/schemas/task.ts.
 * Les erreurs Zod deviennent des 400 VALIDATION_ERROR (errorHandler).
 */
export const tasksRouter = Router();

tasksRouter.get('/', async (req, res) => {
  const query = taskQuerySchema.parse(req.query);
  res.json(await service.listTasks(getAuthUser(req).id, query));
});

tasksRouter.post('/', async (req, res) => {
  const input = createTaskSchema.parse(req.body);
  res.status(201).json(await service.createTask(getAuthUser(req).id, input));
});

tasksRouter.get('/:id', async (req, res) => {
  res.json(await service.getTask(getAuthUser(req).id, req.params.id));
});

tasksRouter.patch('/:id', async (req, res) => {
  const input = updateTaskSchema.parse(req.body);
  res.json(await service.updateTask(getAuthUser(req).id, req.params.id, input));
});

tasksRouter.delete('/:id', async (req, res) => {
  await service.deleteTask(getAuthUser(req).id, req.params.id);
  res.status(204).end();
});
