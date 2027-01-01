import express, { type Router } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Operation } from '../../src/modules/docs/openapi.builders';
import { buildOpenApiDocument } from '../../src/modules/docs/openapi';
import { requestSchemas, responseSchemas } from '../../src/modules/docs/openapi.schemas';
import { makeTestApp } from '../helpers/app';
import { parseWithSpec } from '../helpers/openapi';

const document = buildOpenApiDocument();
const operations = Object.entries(document.paths).flatMap(([path, methods]) =>
  Object.entries(methods).map(([method, operation]) => ({
    name: `${method.toUpperCase()} ${path}`,
    method: method as 'get' | 'post' | 'patch' | 'delete',
    path,
    operation: operation as Operation,
  })),
);

const makeApp = () => makeTestApp({ checkDb: async () => true });

/**
 * Routes réellement montées par createApp(), sous la forme « GET /projects/{id} ».
 * Express 5 ne permet pas de relire le préfixe d'un routeur monté : on observe donc les app.use().
 */
function mountedRoutes(): string[] {
  const use = vi.spyOn(express.application, 'use');
  const app = makeApp();
  const mounts = use.mock.calls as unknown as [string | unknown, ...unknown[]][];

  const routesOf = (prefix: string, router: Router) =>
    router.stack.flatMap(({ route }) =>
      route
        ? route.stack.map(({ method }) => {
            const path = `${prefix}${route.path === '/' ? '' : route.path}`;
            return `${method.toUpperCase()} ${path.replace(/:(\w+)/g, '{$1}')}`;
          })
        : [],
    );

  const viaRouters = mounts.flatMap(([prefix, ...handlers]) =>
    typeof prefix === 'string'
      ? handlers
          .filter((h) => h && 'stack' in (h as object))
          .flatMap((h) => routesOf(prefix, h as Router))
      : [],
  );
  // Une route déclarée directement sur l'application (app.get…) compte aussi.
  return [...new Set([...viaRouters, ...routesOf('', app.router)])]
    .filter((route) => !route.includes(' /api/docs/'))
    .map((route) => route.replace(' /api/', ' /'))
    .sort();
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('UT-DOC : la spécification OpenAPI suit le code', () => {
  it('UT-DOC-01 : documente exactement les routes montées dans Express', () => {
    const mounted = mountedRoutes();

    expect(mounted.length).toBeGreaterThan(20); // garde-fou : l'inspection d'Express fonctionne
    expect(operations.map((o) => o.name).sort()).toEqual(mounted);
  });

  it.each(operations)(
    'UT-DOC-02 : $name : session exigée si et seulement si elle est documentée',
    async ({ method, path, operation }) => {
      const url = `/api${path.replace(/\{\w+\}/g, 'x')}`;
      // Sans cookie, requireAuth répond avant tout accès à la base ; un corps vide donne 400.
      const res = await request(makeApp())[method](url);

      expect(res.status === 401).toBe(operation.security.length > 0);
      expect(Object.keys(operation.responses)).toContain(String(res.status));
    },
  );

  it('UT-DOC-03 : les paramètres de chemin déclarés correspondent à l’URL', () => {
    for (const { name, path, operation } of operations) {
      const inUrl = [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      const declared = (operation.parameters ?? []).filter((p) => p.in === 'path');
      expect(
        declared.map((p) => p.name),
        name,
      ).toEqual(inUrl);
    }
  });

  it('UT-DOC-04 : les exemples de corps sont acceptés par les schémas de validation', () => {
    const withBody = operations.filter((o) => o.operation.requestBody);
    expect(withBody).toHaveLength(9);
    for (const { name, operation } of withBody) {
      const media = operation.requestBody!.content['application/json']!;
      const schemaName = String(media.schema.$ref).split('/').at(-1) as keyof typeof requestSchemas;
      expect(requestSchemas[schemaName].safeParse(media.example).error, name).toBeUndefined();
    }
  });

  it('UT-DOC-05 : les exemples de réponses respectent leur schéma', () => {
    for (const { operation } of operations) {
      for (const { content } of Object.values(operation.responses)) {
        const media = content?.['application/json'];
        if (!media) continue;
        const examples = media.examples
          ? Object.values(media.examples).map((e) => e.value)
          : [media.example];
        for (const example of examples) parseWithSpec(media.schema, example);
      }
    }
  });

  it('UT-DOC-06 : toutes les références existent et les operationId sont uniques', () => {
    const refs = [...JSON.stringify(document).matchAll(/"\$ref":"([^"]+)"/g)].map((m) => m[1]!);
    const known = Object.keys({ ...requestSchemas, ...responseSchemas });

    expect(Object.keys(document.components.schemas).sort()).toEqual(known.sort());
    for (const ref of refs) {
      expect(known).toContain(ref.replace('#/components/schemas/', ''));
    }
    expect(new Set(operations.map((o) => o.operation.operationId)).size).toBe(operations.length);
  });
});

describe('UT-DOC : pages servies sur /api/docs', () => {
  it('UT-DOC-07 : /openapi.json renvoie la spécification sans session', async () => {
    const res = await request(makeApp()).get('/api/docs/openapi.json');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(JSON.parse(JSON.stringify(document)));
  });

  it('UT-DOC-08 : Swagger UI s’affiche, avec ou sans « / » final, et pointe vers la spécification', async () => {
    const redirect = await request(makeApp()).get('/api/docs');
    expect(redirect.status).toBe(301);
    expect(redirect.headers.location).toBe('/api/docs/');

    const page = await request(makeApp()).get('/api/docs/');
    expect(page.status).toBe(200);
    expect(page.text).toContain('<title>API TaskFlow</title>');

    const init = await request(makeApp()).get('/api/docs/swagger-ui-init.js');
    expect(init.text).toContain('/api/docs/openapi.json');
    expect((await request(makeApp()).get('/api/docs/swagger-ui-bundle.js')).status).toBe(200);
  });

  it('UT-DOC-09 : la CSP n’est assouplie que sur /api/docs, et seulement pour le HTTP', async () => {
    const csp = async (path: string) =>
      (await request(makeApp()).get(path)).headers['content-security-policy']!;
    const api = await csp('/api/health');
    const docs = await csp('/api/docs/');

    expect(api).toContain('upgrade-insecure-requests');
    expect(docs).not.toContain('upgrade-insecure-requests');
    expect(docs).toContain("script-src 'self'");
    expect(api.replace(/;?upgrade-insecure-requests/, '')).toBe(docs);
  });
});
