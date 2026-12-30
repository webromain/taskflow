import { Router } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { buildOpenApiDocument } from './openapi';

/**
 * Propriétaire : Nicolas. Monté sur /api/docs (PUBLIC).
 * - GET /api/docs/              : Swagger UI
 * - GET /api/docs/openapi.json  : spécification brute
 *
 * Active aussi en production : elle ne contient aucune donnée ni secret, le contrat est déjà public
 * dans le dépôt, et chaque route documentée vérifie elle-même la session.
 */
export const docsRouter = Router();

const openApiDocument = buildOpenApiDocument();

/**
 * CSP propre à ces pages : celle de helmet, sans `upgrade-insecure-requests`. Cette directive fait
 * charger les scripts en HTTPS, ce qui casse la page là où l'API est servie en HTTP (Safari sur
 * localhost, accès par adresse IP). Le reste de l'API garde la CSP complète.
 */
docsRouter.use(helmet.contentSecurityPolicy({ directives: { upgradeInsecureRequests: null } }));

docsRouter.get('/openapi.json', (_req, res) => {
  res.json(openApiDocument);
});

docsRouter.use(
  swaggerUi.serve,
  swaggerUi.setup(undefined, {
    customSiteTitle: 'API TaskFlow',
    customCss: '.swagger-ui .topbar { display: none }',
    swaggerOptions: {
      url: '/api/docs/openapi.json',
      displayRequestDuration: true,
      defaultModelsExpandDepth: 0,
    },
  }),
);
