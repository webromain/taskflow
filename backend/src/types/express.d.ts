import type { UserSummary } from '@taskflow/shared';

declare global {
  namespace Express {
    interface Request {
      /** Renseigné par le middleware requireAuth. */
      user?: UserSummary;
    }
  }
}

export {};
