import { describe, expect, it } from 'vitest';
import { groupTaskCounts, toMemberDto, toProjectDto } from '../../src/modules/projects/project.dto';
import {
  canManageProject,
  canRemoveMember,
  leavesNoAdmin,
} from '../../src/modules/projects/project.rules';

// UT-PROJ-01 à 06 : schémas, dans shared/tests/project.schema.test.ts
describe('Règles des projets', () => {
  it('UT-PROJ-07 : seul un ADMIN gère le projet', () => {
    expect(canManageProject('ADMIN')).toBe(true);
    expect(canManageProject('MEMBER')).toBe(false);
  });

  it.each([
    ['un ADMIN retire un autre membre', 'ADMIN', 'bob', true],
    ['un ADMIN quitte le projet', 'ADMIN', 'alice', true],
    ['un MEMBER quitte le projet', 'MEMBER', 'alice', true],
    ['un MEMBER retire un autre membre', 'MEMBER', 'bob', false],
  ] as const)('UT-PROJ-08 : %s', (_label, role, target, expected) => {
    expect(canRemoveMember({ userId: 'alice', role }, target)).toBe(expected);
  });

  it.each([
    ['dernier admin retiré', 'ADMIN', null, 1, true],
    ['dernier admin rétrogradé', 'ADMIN', 'MEMBER', 1, true],
    ['dernier admin qui reste admin', 'ADMIN', 'ADMIN', 1, false],
    ['un admin sur deux retiré', 'ADMIN', null, 2, false],
    ['un admin sur deux rétrogradé', 'ADMIN', 'MEMBER', 2, false],
    ['simple membre retiré', 'MEMBER', null, 1, false],
    ['simple membre promu', 'MEMBER', 'ADMIN', 1, false],
  ] as const)(
    'UT-PROJ-09 : dernier administrateur, %s',
    (_label, current, next, count, expected) => {
      expect(leavesNoAdmin(current, next, count)).toBe(expected);
    },
  );
});

describe('Conversion des projets en JSON', () => {
  const createdAt = new Date('2026-12-01T10:00:00.000Z');
  const project = {
    id: 'p1',
    name: 'Refonte',
    description: null,
    endDate: new Date('2027-01-03T00:00:00.000Z'),
    createdById: 'alice',
    createdAt,
    updatedAt: createdAt,
    _count: { members: 2 },
  };

  it('UT-PROJ-10 : groupTaskCounts regroupe par projet et met 0 aux statuts absents', () => {
    const counts = groupTaskCounts([
      { projectId: 'p1', status: 'TODO', _count: { _all: 3 } },
      { projectId: 'p1', status: 'DONE', _count: { _all: 1 } },
      { projectId: 'p2', status: 'IN_PROGRESS', _count: { _all: 2 } },
      { projectId: null, status: 'TODO', _count: { _all: 9 } },
    ]);
    expect(Object.fromEntries(counts)).toEqual({
      p1: { TODO: 3, IN_PROGRESS: 0, DONE: 1 },
      p2: { TODO: 0, IN_PROGRESS: 2, DONE: 0 },
    });
  });

  it('UT-PROJ-11 : toProjectDto renvoie endDate en AAAA-MM-JJ et n’expose pas createdById', () => {
    expect(toProjectDto(project, 'MEMBER')).toEqual({
      id: 'p1',
      name: 'Refonte',
      description: null,
      endDate: '2027-01-03',
      myRole: 'MEMBER',
      memberCount: 2,
      taskCounts: { TODO: 0, IN_PROGRESS: 0, DONE: 0 },
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    expect(toProjectDto({ ...project, endDate: null }, 'ADMIN').endDate).toBeNull();
  });

  it('UT-PROJ-12 : toMemberDto n’expose que les champs du contrat', () => {
    const member = {
      id: 'm1',
      projectId: 'p1',
      userId: 'bob',
      role: 'MEMBER' as const,
      joinedAt: createdAt,
      user: { id: 'bob', name: 'Bob', email: 'bob@test.local' },
    };
    expect(toMemberDto(member)).toEqual({
      userId: 'bob',
      name: 'Bob',
      email: 'bob@test.local',
      role: 'MEMBER',
      joinedAt: '2026-12-01T10:00:00.000Z',
    });
  });
});
