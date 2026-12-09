import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { checkDatabase, prisma } from '../../src/lib/prisma';
import { resetDatabase } from '../helpers/db';

const app = createApp({ corsOrigin: 'http://localhost:5173', checkDb: checkDatabase });

describe('Intégration - santé et base de données', () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it('IT-00a : GET /api/health renvoie 200 avec la vraie base PostgreSQL', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
  });

  it('IT-00b : le schéma est migré et la base de test est vide après reset', async () => {
    await expect(prisma.user.count()).resolves.toBe(0);
    await expect(prisma.task.count()).resolves.toBe(0);
  });

  it("IT-00c : la contrainte d'unicité de l'email est appliquée en base", async () => {
    const data = { name: 'Alice', email: 'alice@test.fr', passwordHash: 'x' };
    await prisma.user.create({ data });

    await expect(prisma.user.create({ data })).rejects.toMatchObject({ code: 'P2002' });
  });
});
