import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import type { ApiErrorBody } from '@taskflow/shared';
import { AppError } from '../utils/AppError';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(AppError.notFound(`Route introuvable : ${req.method} ${req.originalUrl}`));
};

function send(res: Parameters<ErrorRequestHandler>[2], status: number, body: ApiErrorBody) {
  res.status(status).json(body);
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    send(res, 400, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Données invalides',
        details: err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (err instanceof AppError) {
    send(res, err.status, {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  // Erreurs levées par express.json()
  if (err?.type === 'entity.parse.failed') {
    send(res, 400, { error: { code: 'INVALID_JSON', message: 'Le corps de la requête est un JSON invalide' } });
    return;
  }
  if (err?.type === 'entity.too.large') {
    send(res, 413, { error: { code: 'PAYLOAD_TOO_LARGE', message: 'Le corps de la requête est trop volumineux' } });
    return;
  }

  // Paramètre d'URL mal encodé (ex. /api/tasks/%zz) : levée par le routeur d'Express.
  if (err instanceof URIError && 'status' in err && err.status === 400) {
    send(res, 400, { error: { code: 'BAD_REQUEST', message: 'URL mal encodée' } });
    return;
  }

  // Erreur inattendue : on log côté serveur, sans divulguer de détail technique au client.
  console.error(err);
  send(res, 500, { error: { code: 'INTERNAL_ERROR', message: 'Une erreur interne est survenue' } });
};
