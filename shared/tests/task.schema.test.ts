import { describe, expect, it } from 'vitest';
import { createTaskSchema, taskQuerySchema, updateTaskSchema } from '../src';

describe('createTaskSchema', () => {
  it('UT-TASK-01 : applique les valeurs par défaut (priorité NORMAL, statut TODO)', () => {
    expect(createTaskSchema.parse({ title: 'Rédiger le rapport' })).toEqual({
      title: 'Rédiger le rapport',
      priority: 'NORMAL',
      status: 'TODO',
    });
  });

  it('UT-TASK-02 : refuse un titre vide ou composé uniquement d’espaces', () => {
    const result = createTaskSchema.safeParse({ title: '   ' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('Le titre est obligatoire');
  });

  it('UT-TASK-03 : accepte 120 caractères et refuse 121 (limite)', () => {
    expect(createTaskSchema.safeParse({ title: 'a'.repeat(120) }).success).toBe(true);
    expect(createTaskSchema.safeParse({ title: 'a'.repeat(121) }).success).toBe(false);
  });

  it('UT-TASK-04 : refuse une priorité ou un statut inconnu', () => {
    expect(createTaskSchema.safeParse({ title: 't', priority: 'URGENT' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 't', status: 'ARCHIVED' }).success).toBe(false);
  });

  it('UT-TASK-05 : accepte une échéance AAAA-MM-JJ et refuse une date invalide', () => {
    expect(createTaskSchema.safeParse({ title: 't', dueDate: '2026-12-31' }).success).toBe(true);
    expect(createTaskSchema.safeParse({ title: 't', dueDate: '2026-02-30' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 't', dueDate: '31/12/2026' }).success).toBe(false);
  });

  it('UT-TASK-06 : convertit une description vide en null', () => {
    expect(createTaskSchema.parse({ title: 't', description: '  ' }).description).toBeNull();
  });

  it('UT-TASK-07 : refuse les champs non prévus (creatorId imposé par le client)', () => {
    expect(createTaskSchema.safeParse({ title: 't', creatorId: 'autre-user' }).success).toBe(false);
  });
});

describe('updateTaskSchema', () => {
  it('UT-TASK-08 : accepte une mise à jour partielle sans réappliquer les valeurs par défaut', () => {
    expect(updateTaskSchema.parse({ status: 'DONE' })).toEqual({ status: 'DONE' });
  });

  it('UT-TASK-09 : refuse une mise à jour vide', () => {
    expect(updateTaskSchema.safeParse({}).success).toBe(false);
  });

  it("UT-TASK-10 : permet d'effacer l'échéance et le responsable avec null", () => {
    expect(updateTaskSchema.parse({ dueDate: null, assigneeId: null })).toEqual({
      dueDate: null,
      assigneeId: null,
    });
  });
});

describe('taskQuerySchema', () => {
  it('UT-FILT-01 : applique la pagination et le tri par défaut', () => {
    expect(taskQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20, sort: '-updatedAt' });
  });

  it('UT-FILT-02 : convertit les paramètres de query string', () => {
    expect(
      taskQuerySchema.parse({ page: '2', pageSize: '50', overdue: 'false', status: 'TODO', q: ' rapport ' }),
    ).toMatchObject({ page: 2, pageSize: 50, overdue: false, status: 'TODO', q: 'rapport' });
  });

  it('UT-FILT-03 : refuse une plage de dates incohérente (début > fin)', () => {
    const result = taskQuerySchema.safeParse({ dueFrom: '2026-12-31', dueTo: '2026-12-01' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['dueTo']);
  });

  it('UT-FILT-04 : refuse pageSize > 100 et page 0 (limites)', () => {
    expect(taskQuerySchema.safeParse({ pageSize: '101' }).success).toBe(false);
    expect(taskQuerySchema.safeParse({ page: '0' }).success).toBe(false);
  });

  it('UT-FILT-05 : refuse un tri ou un booléen invalide', () => {
    expect(taskQuerySchema.safeParse({ sort: 'title; DROP TABLE' }).success).toBe(false);
    expect(taskQuerySchema.safeParse({ overdue: 'oui' }).success).toBe(false);
  });
});
