import type { Prisma, ProjectRole } from '@prisma/client';
import { prisma } from '../../src/lib/prisma';
import { hashPassword } from '../../src/lib/password';

/**
 * Fabriques de données de test : chaque test crée exactement les données dont il a besoin.
 * À combiner avec resetDatabase() (helpers/db.ts) dans un beforeEach.
 */

export const DEFAULT_TEST_PASSWORD = 'Password123';
let sequence = 0;
const next = () => `${Date.now().toString(36)}${(++sequence).toString(36)}`;

/** Crée un utilisateur. `password` (en clair) est renvoyé pour les tests de login. */
export async function createUser(overrides: { name?: string; email?: string; password?: string } = {}) {
  const id = next();
  const password = overrides.password ?? DEFAULT_TEST_PASSWORD;
  const user = await prisma.user.create({
    data: {
      name: overrides.name ?? `Utilisateur ${id}`,
      email: overrides.email ?? `user-${id}@test.local`,
      passwordHash: await hashPassword(password, 4), // coût faible : tests rapides
    },
  });
  return { ...user, password };
}

/** Crée un projet dont `owner` est ADMIN. */
export async function createProject(
  owner: { id: string },
  overrides: Partial<Omit<Prisma.ProjectUncheckedCreateInput, 'createdById'>> = {},
) {
  return prisma.project.create({
    data: {
      name: `Projet ${next()}`,
      ...overrides,
      createdById: owner.id,
      members: { create: { userId: owner.id, role: 'ADMIN' } },
    },
  });
}

/** Ajoute un membre à un projet. */
export function addMember(project: { id: string }, user: { id: string }, role: ProjectRole = 'MEMBER') {
  return prisma.projectMember.create({ data: { projectId: project.id, userId: user.id, role } });
}

/**
 * Crée une tâche. `dueDate` accepte "AAAA-MM-JJ" pour plus de lisibilité.
 * Ex. : createTask(alice, { status: 'IN_PROGRESS', dueDate: '2026-12-01', projectId: p.id })
 */
export async function createTask(
  creator: { id: string },
  overrides: Partial<Omit<Prisma.TaskUncheckedCreateInput, 'creatorId' | 'dueDate'>> & {
    dueDate?: string | Date | null;
  } = {},
) {
  const { dueDate, ...rest } = overrides;
  return prisma.task.create({
    data: {
      title: `Tâche ${next()}`,
      ...rest,
      dueDate: typeof dueDate === 'string' ? new Date(`${dueDate}T00:00:00.000Z`) : dueDate,
      creatorId: creator.id,
    },
  });
}

/** "AAAA-MM-JJ" décalé de `days` jours par rapport à aujourd'hui (UTC). */
export function daysFromToday(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
