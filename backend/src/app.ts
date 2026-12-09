import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { createHealthRouter, type DbCheck } from './modules/health/health.routes';

export interface AppDeps {
  corsOrigin: string;
  /** Injectée pour pouvoir tester l'app sans base de données. */
  checkDb: DbCheck;
}

export function createApp({ corsOrigin, checkDb }: AppDeps) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api/health', createHealthRouter(checkDb));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
