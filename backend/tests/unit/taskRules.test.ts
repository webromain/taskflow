import { describe, expect, it } from 'vitest';
import {
  addDays,
  canDelete,
  canEdit,
  canView,
  checkAssignment,
  isDueSoon,
  isOverdue,
  todayDateOnly,
  type TaskOwnership,
} from '../../src/modules/tasks/task.rules';

const TODAY = '2026-12-10';

describe('UT-TASK-DATE : calcul des dates', () => {
  it('UT-TASK-DATE-01 : todayDateOnly renvoie la date UTC au format AAAA-MM-JJ', () => {
    expect(todayDateOnly(new Date('2026-12-10T23:59:59.000Z'))).toBe('2026-12-10');
    expect(todayDateOnly(new Date('2026-12-11T00:00:00.000Z'))).toBe('2026-12-11');
  });

  it('UT-TASK-DATE-02 : addDays gère les changements de mois et d’année', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); // année bissextile
  });
});

describe('UT-TASK-OVERDUE : isOverdue', () => {
  it.each([
    ['hier, à faire', '2026-12-09', 'TODO', true],
    ['il y a un an, en cours', '2025-12-10', 'IN_PROGRESS', true],
    ['hier mais terminée', '2026-12-09', 'DONE', false],
    ['aujourd’hui (pas encore en retard)', '2026-12-10', 'TODO', false],
    ['demain', '2026-12-11', 'TODO', false],
    ['sans échéance', null, 'TODO', false],
  ] as const)('UT-TASK-OVERDUE-01 : %s → %s', (_label, dueDate, status, expected) => {
    expect(isOverdue({ dueDate, status }, TODAY)).toBe(expected);
  });
});

describe('UT-TASK-DUESOON : isDueSoon (fenêtre de 3 jours)', () => {
  it.each([
    ['aujourd’hui', '2026-12-10', 'TODO', true],
    ['dans 1 jour', '2026-12-11', 'IN_PROGRESS', true],
    ['dans 3 jours (borne incluse)', '2026-12-13', 'TODO', true],
    ['dans 4 jours', '2026-12-14', 'TODO', false],
    ['hier (en retard, pas proche)', '2026-12-09', 'TODO', false],
    ['dans 1 jour mais terminée', '2026-12-11', 'DONE', false],
    ['sans échéance', null, 'TODO', false],
  ] as const)('UT-TASK-DUESOON-01 : %s → %s', (_label, dueDate, status, expected) => {
    expect(isDueSoon({ dueDate, status }, TODAY)).toBe(expected);
  });

  it('UT-TASK-DUESOON-02 : une tâche n’est jamais à la fois en retard et proche de l’échéance', () => {
    for (let offset = -5; offset <= 5; offset++) {
      const task = { dueDate: addDays(TODAY, offset), status: 'TODO' as const };
      expect(isOverdue(task, TODAY) && isDueSoon(task, TODAY)).toBe(false);
    }
  });
});

describe('UT-TASK-RIGHTS : droits sur les tâches', () => {
  const CREATOR = 'creator';
  const ASSIGNEE = 'assignee';
  const OTHER = 'other';
  const personal: TaskOwnership = { creatorId: CREATOR, assigneeId: null, projectId: null };
  const personalAssigned: TaskOwnership = {
    creatorId: CREATOR,
    assigneeId: CREATOR,
    projectId: null,
  };
  const inProject: TaskOwnership = { creatorId: CREATOR, assigneeId: ASSIGNEE, projectId: 'p1' };

  it('UT-TASK-RIGHTS-01 : tâche personnelle : seul le créateur la voit, la modifie et la supprime', () => {
    expect(canView(personal, CREATOR, null)).toBe(true);
    expect(canEdit(personal, CREATOR, null)).toBe(true);
    expect(canDelete(personal, CREATOR, null)).toBe(true);
    expect(canView(personal, OTHER, null)).toBe(false);
    expect(canEdit(personal, OTHER, null)).toBe(false);
    expect(canDelete(personal, OTHER, null)).toBe(false);
    expect(canView(personalAssigned, CREATOR, null)).toBe(true);
  });

  it('UT-TASK-RIGHTS-02 : projet : un simple membre voit la tâche mais ne peut ni la modifier ni la supprimer', () => {
    expect(canView(inProject, OTHER, 'MEMBER')).toBe(true);
    expect(canEdit(inProject, OTHER, 'MEMBER')).toBe(false);
    expect(canDelete(inProject, OTHER, 'MEMBER')).toBe(false);
  });

  it('UT-TASK-RIGHTS-03 : projet : le responsable modifie mais ne supprime pas', () => {
    expect(canView(inProject, ASSIGNEE, 'MEMBER')).toBe(true);
    expect(canEdit(inProject, ASSIGNEE, 'MEMBER')).toBe(true);
    expect(canDelete(inProject, ASSIGNEE, 'MEMBER')).toBe(false);
  });

  it('UT-TASK-RIGHTS-04 : projet : le créateur modifie et supprime', () => {
    expect(canEdit(inProject, CREATOR, 'MEMBER')).toBe(true);
    expect(canDelete(inProject, CREATOR, 'MEMBER')).toBe(true);
  });

  it('UT-TASK-RIGHTS-05 : projet : un ADMIN modifie et supprime toutes les tâches', () => {
    expect(canView(inProject, OTHER, 'ADMIN')).toBe(true);
    expect(canEdit(inProject, OTHER, 'ADMIN')).toBe(true);
    expect(canDelete(inProject, OTHER, 'ADMIN')).toBe(true);
  });

  it('UT-TASK-RIGHTS-06 : un non-membre ne voit pas une tâche de projet qui ne le concerne pas', () => {
    expect(canView(inProject, OTHER, null)).toBe(false);
    expect(canEdit(inProject, OTHER, null)).toBe(false);
    expect(canDelete(inProject, OTHER, null)).toBe(false);
  });

  it('UT-TASK-RIGHTS-07 : un rôle ADMIN n’a aucun effet sur une tâche personnelle', () => {
    expect(canEdit(personal, OTHER, 'ADMIN')).toBe(false);
    expect(canDelete(personal, OTHER, 'ADMIN')).toBe(false);
  });
});

describe('UT-TASK-ASSIGN : règles d’assignation', () => {
  it('UT-TASK-ASSIGN-01 : sans responsable, toujours valide', () => {
    expect(checkAssignment({ creatorId: 'a', projectId: null, assigneeId: null }, false)).toEqual({
      ok: true,
    });
    expect(checkAssignment({ creatorId: 'a', projectId: 'p', assigneeId: null }, false)).toEqual({
      ok: true,
    });
  });

  it('UT-TASK-ASSIGN-02 : tâche personnelle : assignable uniquement à son créateur', () => {
    expect(checkAssignment({ creatorId: 'a', projectId: null, assigneeId: 'a' }, false).ok).toBe(
      true,
    );
    const refused = checkAssignment({ creatorId: 'a', projectId: null, assigneeId: 'b' }, true);
    expect(refused).toEqual({ ok: false, message: expect.stringContaining('personnelle') });
  });

  it('UT-TASK-ASSIGN-03 : tâche de projet : assignable uniquement à un membre', () => {
    expect(checkAssignment({ creatorId: 'a', projectId: 'p', assigneeId: 'b' }, true).ok).toBe(
      true,
    );
    const refused = checkAssignment({ creatorId: 'a', projectId: 'p', assigneeId: 'b' }, false);
    expect(refused).toEqual({ ok: false, message: 'Le responsable doit être membre du projet' });
  });
});
