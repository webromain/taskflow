import { Router } from 'express';
import type { HealthResponse } from '@taskflow/shared';

export type DbCheck = () => Promise<boolean>;

export function createHealthRouter(checkDb: DbCheck) {
  const router = Router();

  router.get('/', async (_req, res) => {
    const dbUp = await checkDb().catch(() => false);
    const body: HealthResponse = {
      status: dbUp ? 'ok' : 'degraded',
      db: dbUp ? 'up' : 'down',
      timestamp: new Date().toISOString(),
    };
    res.status(dbUp ? 200 : 503).json(body);
  });

  return router;
}
