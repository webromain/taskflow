import {
  addMemberSchema,
  createProjectSchema,
  updateMemberRoleSchema,
  updateProjectSchema,
} from '@taskflow/shared';
import { Router } from 'express';
import { getAuthUser } from '../../middlewares/requireAuth';
import * as members from './member.service';
import * as projects from './project.service';

/**
 * Propriétaire : Nicolas. Monté sur /api/projects, PROTÉGÉ par requireAuth.
 * Voir docs/api.md §Projets et §Membres, shared/src/schemas/project.ts.
 * Comme pour les tâches, le corps est validé (400) avant de vérifier les droits (404 / 403).
 */
export const projectsRouter = Router();

projectsRouter.get('/', async (req, res) => {
  res.json(await projects.listProjects(getAuthUser(req).id));
});

projectsRouter.post('/', async (req, res) => {
  const input = createProjectSchema.parse(req.body);
  res.status(201).json(await projects.createProject(getAuthUser(req).id, input));
});

projectsRouter.get('/:id', async (req, res) => {
  res.json(await projects.getProject(getAuthUser(req).id, req.params.id));
});

projectsRouter.patch('/:id', async (req, res) => {
  const input = updateProjectSchema.parse(req.body);
  res.json(await projects.updateProject(getAuthUser(req).id, req.params.id, input));
});

projectsRouter.delete('/:id', async (req, res) => {
  await projects.deleteProject(getAuthUser(req).id, req.params.id);
  res.status(204).end();
});

// ---------------------------------------------------------------------------
// Membres
// ---------------------------------------------------------------------------

projectsRouter.get('/:id/members', async (req, res) => {
  res.json(await members.listMembers(getAuthUser(req).id, req.params.id));
});

projectsRouter.post('/:id/members', async (req, res) => {
  const input = addMemberSchema.parse(req.body);
  res.status(201).json(await members.addMember(getAuthUser(req).id, req.params.id, input));
});

projectsRouter.patch('/:id/members/:userId', async (req, res) => {
  const { role } = updateMemberRoleSchema.parse(req.body);
  const { id, userId } = req.params;
  res.json(await members.updateMemberRole(getAuthUser(req).id, id, userId, role));
});

projectsRouter.delete('/:id/members/:userId', async (req, res) => {
  const { id, userId } = req.params;
  await members.removeMember(getAuthUser(req).id, id, userId);
  res.status(204).end();
});
