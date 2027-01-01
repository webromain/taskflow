import type { Response } from 'supertest';
import { expect } from 'vitest';
import { buildOpenApiDocument } from '../../src/modules/docs/openapi';
import type { Operation } from '../../src/modules/docs/openapi.builders';
import {
  responseSchemas,
  type JsonSchema,
  type ResponseSchemaName,
} from '../../src/modules/docs/openapi.schemas';

const paths = buildOpenApiDocument().paths as Record<string, Record<string, Operation>>;

/** Valide une valeur avec le schéma d'une réponse de la spec ($ref, ou tableau de $ref). Lève si invalide. */
export function parseWithSpec(schema: JsonSchema, value: unknown): void {
  if (schema.type === 'array') {
    expect(Array.isArray(value)).toBe(true);
    for (const item of value as unknown[]) parseWithSpec(schema.items as JsonSchema, item);
    return;
  }
  const name = String(schema.$ref).split('/').at(-1) as ResponseSchemaName;
  responseSchemas[name].parse(value);
}

/** Vérifie qu'une réponse réelle a un statut et un corps documentés. `route` : « GET /tasks/{id} ». */
export function expectDocumented(route: string, res: Response): void {
  const [method, path] = route.split(' ') as [string, string];
  const documented = paths[path]?.[method.toLowerCase()]?.responses[String(res.status)];
  if (!documented) throw new Error(`${route} : réponse ${res.status} non documentée`);

  const media = documented.content?.['application/json'];
  if (media) parseWithSpec(media.schema, res.body);
  else expect(res.text).toBe('');
}
