import type { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { accessibleTasksWhere } from '../../src/modules/tasks/task.access';
import {
  buildTaskOrderBy,
  buildTaskWhere,
  dueSoonWhere,
  notOverdueWhere,
  overdueWhere,
  paginate,
} from '../../src/modules/tasks/task.query';

const USER = 'user-1';
const TODAY = '2026-12-10';
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

/** Conditions ajoutées après le périmètre de visibilité. */
function conditions(where: Prisma.TaskWhereInput) {
  const and = where.AND as Prisma.TaskWhereInput[];
  expect(and[0]).toEqual(accessibleTasksWhere(USER));
  return and.slice(1);
}

describe('UT-TASK-FILTER : buildTaskWhere', () => {
  it('UT-TASK-FILTER-01 : sans filtre, se limite au périmètre de visibilité', () => {
    expect(buildTaskWhere({}, USER, TODAY)).toEqual({ AND: [accessibleTasksWhere(USER)] });
  });

  it('UT-TASK-FILTER-02 : statut, priorité et projet sont combinés en ET avec la visibilité', () => {
    const where = buildTaskWhere(
      { status: 'TODO', priority: 'HIGH', projectId: 'p1' },
      USER,
      TODAY,
    );
    expect(conditions(where)).toEqual([
      { status: 'TODO' },
      { priority: 'HIGH' },
      { projectId: 'p1' },
    ]);
  });

  it.each([
    ['me', { assigneeId: USER }],
    ['none', { assigneeId: null }],
    ['u-42', { assigneeId: 'u-42' }],
  ])('UT-TASK-FILTER-03 : assigneeId=%s', (assigneeId, expected) => {
    expect(conditions(buildTaskWhere({ assigneeId }, USER, TODAY))).toEqual([expected]);
  });

  it('UT-TASK-FILTER-04 : bornes d’échéance incluses, seules ou ensemble', () => {
    expect(
      conditions(buildTaskWhere({ dueFrom: '2026-12-01', dueTo: '2026-12-31' }, USER, TODAY)),
    ).toEqual([{ dueDate: { gte: d('2026-12-01'), lte: d('2026-12-31') } }]);
    expect(conditions(buildTaskWhere({ dueFrom: '2026-12-01' }, USER, TODAY))).toEqual([
      { dueDate: { gte: d('2026-12-01') } },
    ]);
    expect(conditions(buildTaskWhere({ dueTo: '2026-12-31' }, USER, TODAY))).toEqual([
      { dueDate: { lte: d('2026-12-31') } },
    ]);
  });

  it('UT-TASK-FILTER-05 : overdue=true / false sont exactement complémentaires', () => {
    expect(conditions(buildTaskWhere({ overdue: true }, USER, TODAY))).toEqual([
      overdueWhere(TODAY),
    ]);
    expect(conditions(buildTaskWhere({ overdue: false }, USER, TODAY))).toEqual([
      notOverdueWhere(TODAY),
    ]);
  });

  it('UT-TASK-FILTER-09 : overdue=false garde explicitement les tâches sans échéance (pas de NOT sur NULL)', () => {
    expect(notOverdueWhere(TODAY)).toEqual({
      OR: [{ dueDate: null }, { dueDate: { gte: d(TODAY) } }, { status: 'DONE' }],
    });
  });

  it('UT-TASK-FILTER-06 : q cherche dans le titre sans tenir compte de la casse', () => {
    expect(conditions(buildTaskWhere({ q: 'rapport' }, USER, TODAY))).toEqual([
      { title: { contains: 'rapport', mode: 'insensitive' } },
    ]);
  });

  it('UT-TASK-FILTER-10 : les jokers % et _ de q sont cherchés littéralement (AN-06)', () => {
    expect(conditions(buildTaskWhere({ q: '100%_\\' }, USER, TODAY))).toEqual([
      { title: { contains: '100\\%\\_\\\\', mode: 'insensitive' } },
    ]);
  });

  it('UT-TASK-FILTER-07 : une chaîne vide n’ajoute pas de filtre', () => {
    expect(buildTaskWhere({ q: '' }, USER, TODAY)).toEqual({ AND: [accessibleTasksWhere(USER)] });
  });

  it('UT-TASK-FILTER-08 : overdueWhere et dueSoonWhere excluent les tâches terminées', () => {
    expect(overdueWhere(TODAY)).toEqual({ dueDate: { lt: d(TODAY) }, status: { not: 'DONE' } });
    expect(dueSoonWhere(TODAY)).toEqual({
      dueDate: { gte: d(TODAY), lte: d('2026-12-13') },
      status: { not: 'DONE' },
    });
  });
});

describe('UT-TASK-SORT : buildTaskOrderBy', () => {
  it.each([
    ['createdAt', { createdAt: 'asc' }],
    ['-updatedAt', { updatedAt: 'desc' }],
    ['priority', { priority: 'asc' }],
    ['-priority', { priority: 'desc' }],
    ['dueDate', { dueDate: { sort: 'asc', nulls: 'last' } }],
    ['-dueDate', { dueDate: { sort: 'desc', nulls: 'last' } }],
  ] as const)('UT-TASK-SORT-01 : %s', (sort, expected) => {
    expect(buildTaskOrderBy(sort)).toEqual([expected, { id: 'asc' }]);
  });
});

describe('UT-TASK-PAGE : paginate', () => {
  it('UT-TASK-PAGE-01 : calcule skip / take', () => {
    expect(paginate(1, 20)).toEqual({ skip: 0, take: 20 });
    expect(paginate(3, 10)).toEqual({ skip: 20, take: 10 });
  });
});
