import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { rejectNullBytes } from './middlewares/rejectNullBytes';
import { createRequireAuth } from './middlewares/requireAuth';
import { createAuthRouter } from './modules/auth/auth.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { docsRouter } from './modules/docs/docs.routes';
import { createHealthRouter, type DbCheck } from './modules/health/health.routes';
import { projectsRouter } from './modules/projects/projects.routes';
import { tasksRouter } from './modules/tasks/tasks.routes';
import { usersRouter } from './modules/users/users.routes';

export interface AppDeps {
  corsOrigin: string;
  jwtSecret: string;
  /** true en production (cookies uniquement en HTTPS). */
  secureCookies: boolean;
  /** Injectée pour pouvoir tester l'app sans base de données. */
  checkDb: DbCheck;
}

export function createApp({ corsOrigin, jwtSecret, secureCookies, checkDb }: AppDeps) {
  const app = express();
  const requireAuth = createRequireAuth(jwtSecret);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(rejectNullBytes);

  // Routes publiques
  app.use('/api/health', createHealthRouter(checkDb));
  app.use('/api/docs', docsRouter);
  app.use('/api/auth', createAuthRouter({ jwtSecret, secureCookies }));

  // Routes protégées (cookie de session obligatoire)
  app.use('/api/users', requireAuth, usersRouter);
  app.use('/api/projects', requireAuth, projectsRouter);
  app.use('/api/tasks', requireAuth, tasksRouter);
  app.use('/api/dashboard', requireAuth, dashboardRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
