import type { ApiErrorBody } from '@taskflow/shared';
import type { z } from 'zod';
import { AUTH_COOKIE_NAME } from '../../lib/authCookie';
import {
  schemaRef,
  toInputJsonSchema,
  type JsonSchema,
  type RequestSchemaName,
  type ResponseSchemaName,
} from './openapi.schemas';

/** Petites fonctions qui évitent de répéter la structure verbeuse d'OpenAPI dans openapi.ts. */

export interface MediaType {
  schema: JsonSchema;
  example?: unknown;
  examples?: Record<string, { summary?: string; value: unknown }>;
}
export interface ResponseObject {
  description: string;
  headers?: Record<string, { description: string; schema: JsonSchema }>;
  content?: Record<string, MediaType>;
}
export interface Parameter {
  name: string;
  in: 'path' | 'query';
  required: boolean;
  description?: string;
  schema: JsonSchema;
}
export interface Operation {
  tags: string[];
  operationId: string;
  summary: string;
  description?: string;
  security: Record<string, string[]>[];
  parameters?: Parameter[];
  requestBody?: { required: boolean; content: Record<string, MediaType> };
  responses: Record<string, ResponseObject>;
}

const JSON_TYPE = 'application/json';

// ---------------------------------------------------------------------------
// Réponses
// ---------------------------------------------------------------------------

type Headers = ResponseObject['headers'];

export function ok(
  description: string,
  schema: ResponseSchemaName | { arrayOf: ResponseSchemaName },
  example: unknown,
  headers?: Headers,
): ResponseObject {
  const jsonSchema =
    typeof schema === 'string'
      ? schemaRef(schema)
      : { type: 'array', items: schemaRef(schema.arrayOf) };
  return {
    description,
    ...(headers ? { headers } : {}),
    content: { [JSON_TYPE]: { schema: jsonSchema, example } },
  };
}

export const noContent = (description: string, headers?: Headers): ResponseObject => ({
  description,
  ...(headers ? { headers } : {}),
});

type ErrorBody = ApiErrorBody['error'];

/** Réponse d'erreur avec un exemple par cas (clé = nom affiché dans Swagger UI). */
export function errors(
  description: string,
  cases: Record<string, ErrorBody>,
  headers?: Headers,
): ResponseObject {
  return {
    description,
    ...(headers ? { headers } : {}),
    content: {
      [JSON_TYPE]: {
        schema: schemaRef('ApiErrorBody'),
        examples: Object.fromEntries(
          Object.entries(cases).map(([name, error]) => [name, { value: { error } }]),
        ),
      },
    },
  };
}

export const invalidData = (field: string, message: string): ErrorBody => ({
  code: 'VALIDATION_ERROR',
  message: 'Données invalides',
  details: [{ field, message }],
});

export const invalidJson: ErrorBody = {
  code: 'INVALID_JSON',
  message: 'Le corps de la requête est un JSON invalide',
};

export const forbidden = (message: string) =>
  errors('Action interdite avec votre rôle ou sur cette ressource', {
    interdit: { code: 'FORBIDDEN', message },
  });

// ---------------------------------------------------------------------------
// Requêtes
// ---------------------------------------------------------------------------

export const body = (schema: RequestSchemaName, example: unknown): Operation['requestBody'] => ({
  required: true,
  content: { [JSON_TYPE]: { schema: schemaRef(schema), example } },
});

export const pathId = (name: string, description: string): Parameter => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'string' },
});

/** Un paramètre par propriété du schéma zod de la query string. */
export function queryParams(schema: z.ZodType, descriptions: Record<string, string>): Parameter[] {
  const { properties, required = [] } = toInputJsonSchema(schema) as {
    properties: Record<string, JsonSchema>;
    required?: string[];
  };
  return Object.entries(properties).map(([name, property]) => ({
    name,
    in: 'query',
    required: required.includes(name),
    ...(descriptions[name] ? { description: descriptions[name] } : {}),
    schema: property,
  }));
}

// ---------------------------------------------------------------------------
// Opérations
// ---------------------------------------------------------------------------

type OperationInput = Omit<Operation, 'security' | 'tags'>;

const unauthorized = errors('Pas de session valide', {
  'non connecté': { code: 'UNAUTHORIZED', message: 'Authentification requise' },
  'session expirée ou invalide': {
    code: 'UNAUTHORIZED',
    message: 'Session invalide ou expirée',
  },
});
const payloadTooLarge = errors('Corps supérieur à 100 ko', {
  'trop volumineux': {
    code: 'PAYLOAD_TOO_LARGE',
    message: 'Le corps de la requête est trop volumineux',
  },
});
const internalError = errors('Erreur inattendue, sans détail technique', {
  'erreur interne': { code: 'INTERNAL_ERROR', message: 'Une erreur interne est survenue' },
});

/** Route sans session. Les réponses communes (413, 500) sont ajoutées si la route a un corps. */
export function publicRoute(tag: string, input: OperationInput): Operation {
  return {
    tags: [tag],
    security: [],
    ...input,
    responses: {
      ...input.responses,
      ...(input.requestBody ? { 413: payloadTooLarge, 500: internalError } : {}),
    },
  };
}

/** Route derrière requireAuth : ajoute l'exigence du cookie, le 401 et le 500. */
export function privateRoute(tag: string, input: OperationInput): Operation {
  return {
    tags: [tag],
    ...input,
    security: [{ [AUTH_COOKIE_NAME]: [] }],
    responses: {
      401: unauthorized,
      ...input.responses,
      ...(input.requestBody ? { 413: payloadTooLarge } : {}),
      500: internalError,
    },
  };
}
