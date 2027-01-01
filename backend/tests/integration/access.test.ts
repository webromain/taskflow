import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import {
  getProjectRole,
  isProjectAdmin,
  isProjectMember,
} from '../../src/modules/projects/project.policy';
import { accessibleTasksWhere } from '../../src/modules/tasks/task.access';
import { resetDatabase } from '../helpers/db';
import { addMember, createProject, createTask, createUser } from '../helpers/factories';

describe('Règles d’accès partagées', () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it('IT-ACCESS-01 : accessibleTasksWhere : créateur, assigné et membres du projet voient la tâche ; un étranger non', async () => {
    const [alice, bob, carol, mallory] = await Promise.all([
      createUser(),
      createUser(),
      createUser(),
      createUser(),
    ]);
    const project = await createProject(alice);
    await addMember(project, carol);

    const personal = await createTask(alice, { title: 'Perso Alice' });
    const assignedToBob = await createTask(alice, { title: 'Pour Bob', assigneeId: bob.id });
    const inProject = await createTask(alice, { title: 'Dans le projet', projectId: project.id });

    const visibleTo = async (userId: string) =>
      (await prisma.task.findMany({ where: accessibleTasksWhere(userId), select: { id: true } }))
        .map((t) => t.id)
        .sort();

    expect(await visibleTo(alice.id)).toEqual([personal.id, assignedToBob.id, inProject.id].sort());
    expect(await visibleTo(bob.id)).toEqual([assignedToBob.id]);
    expect(await visibleTo(carol.id)).toEqual([inProject.id]);
    expect(await visibleTo(mallory.id)).toEqual([]);
  });

  it('IT-ACCESS-02 : project.policy : distingue admin, membre et non-membre', async () => {
    const [alice, bob, mallory] = await Promise.all([createUser(), createUser(), createUser()]);
    const project = await createProject(alice);
    await addMember(project, bob);

    expect(await getProjectRole(alice.id, project.id)).toBe('ADMIN');
    expect(await isProjectAdmin(alice.id, project.id)).toBe(true);
    expect(await isProjectMember(bob.id, project.id)).toBe(true);
    expect(await isProjectAdmin(bob.id, project.id)).toBe(false);
    expect(await isProjectMember(mallory.id, project.id)).toBe(false);
    expect(await getProjectRole(mallory.id, project.id)).toBeNull();
  });

  it('IT-ACCESS-03 : les échéances sont stockées comme des dates sans heure', async () => {
    const alice = await createUser();
    const task = await createTask(alice, { dueDate: '2026-12-31' });

    const stored = await prisma.task.findUniqueOrThrow({ where: { id: task.id } });
    expect(stored.dueDate?.toISOString()).toBe('2026-12-31T00:00:00.000Z');
  });
});
