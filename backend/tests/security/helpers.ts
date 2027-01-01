import type { Router } from 'express';
import request, { type Response } from 'supertest';
import { AUTH_COOKIE_NAME } from '../../src/lib/authCookie';
import { prisma } from '../../src/lib/prisma';
import { dashboardRouter } from '../../src/modules/dashboard/dashboard.routes';
import { projectsRouter } from '../../src/modules/projects/projects.routes';
import { tasksRouter } from '../../src/modules/tasks/tasks.routes';
import { usersRouter } from '../../src/modules/users/users.routes';
import type { makeTestApp } from '../helpers/app';
import { addMember, createProject, createTask, createUser } from '../helpers/factories';

export type TestApp = ReturnType<typeof makeTestApp>;
export type Method = 'get' | 'post' | 'patch' | 'delete';

/** Envoie une requête, avec ou sans session. */
export function send(app: TestApp, method: Method, url: string, cookie?: string, body?: unknown) {
  const req = request(app)[method](url);
  if (cookie) req.set('Cookie', cookie);
  return req.send(body as object | undefined);
}

function routesOf(prefix: string, router: Router): [Method, string][] {
  return router.stack.flatMap(({ route }) =>
    route
      ? route.stack.map((layer): [Method, string] => [
          layer.method as Method,
          `${prefix}${route.path === '/' ? '' : route.path}`,
        ])
      : [],
  );
}

/**
 * Toutes les routes privées, lues dans les routeurs eux-mêmes : une route ajoutée plus tard à l'un
 * d'eux est testée automatiquement. Les chemins contiennent :id et :userId.
 */
export const PRIVATE_ROUTES: [Method, string][] = [
  ['get', '/api/auth/me'],
  ...routesOf('/api/users', usersRouter),
  ...routesOf('/api/projects', projectsRouter),
  ...routesOf('/api/tasks', tasksRouter),
  ...routesOf('/api/dashboard', dashboardRouter),
];

/** En-tête Set-Cookie de la session, ou undefined. */
export function sessionCookie(res: Response): string | undefined {
  const cookies = (res.headers['set-cookie'] ?? []) as unknown as string[];
  return cookies.find((c) => c.startsWith(`${AUTH_COOKIE_NAME}=`));
}

/**
 * Décor commun : Alice est ADMIN d'un projet, Bob en est simple MEMBER, Mallory y est étrangère.
 * Alice a une tâche personnelle et une tâche dans le projet.
 */
export async function createScene() {
  const [alice, bob, mallory] = await Promise.all([
    createUser({ name: 'Alice', email: 'alice@test.fr' }),
    createUser({ name: 'Bob', email: 'bob@test.fr' }),
    createUser({ name: 'Mallory', email: 'mallory@test.fr' }),
  ]);
  const project = await createProject(alice, { name: 'Projet confidentiel' });
  await addMember(project, bob);
  const personalTask = await createTask(alice, { title: 'Tâche personnelle secrète' });
  const projectTask = await createTask(alice, {
    title: 'Tâche de projet secrète',
    projectId: project.id,
  });
  return { alice, bob, mallory, project, personalTask, projectTask };
}

/** Contenu complet de la base, pour vérifier qu'une attaque n'a RIEN modifié. */
export async function snapshot() {
  const orderBy = { id: 'asc' } as const;
  return {
    users: await prisma.user.findMany({ orderBy }),
    projects: await prisma.project.findMany({ orderBy }),
    members: await prisma.projectMember.findMany({ orderBy }),
    tasks: await prisma.task.findMany({ orderBy }),
  };
}
