import { describe, expect, it } from 'vitest';
import { toQueryString } from '../../../src/api/tasks';
import { errorMessage, fieldErrorsFrom, formatDueDate } from '../../../src/features/tasks/format';
import {
  countActiveFilters,
  filtersToSearchParams,
  parseFilters,
  updateFilters,
} from '../../../src/features/tasks/taskFilters';
import { ApiError } from '../../../src/api/client';

const parse = (qs: string) => parseFilters(new URLSearchParams(qs));

describe('UT-FRONT-FILTER : filtres de la page Tâches (URL)', () => {
  it('UT-FRONT-FILTER-01 : lit et convertit les filtres valides', () => {
    expect(
      parse(
        'status=TODO&priority=HIGH&assigneeId=me&overdue=true&q=rapport&dueFrom=2026-12-01&page=2&sort=dueDate',
      ),
    ).toEqual({
      status: 'TODO',
      priority: 'HIGH',
      assigneeId: 'me',
      overdue: true,
      q: 'rapport',
      dueFrom: '2026-12-01',
      page: 2,
      sort: 'dueDate',
    });
  });

  it('UT-FRONT-FILTER-02 : ignore les valeurs invalides ou vides au lieu de planter', () => {
    expect(
      parse('status=FINI&priority=&page=-3&sort=titre&overdue=oui&dueFrom=31/12/2026'),
    ).toEqual({});
  });

  it('UT-FRONT-FILTER-03 : supprime les valeurs par défaut (page 1, tri par dernière modification)', () => {
    expect(parse('page=1&sort=-updatedAt')).toEqual({});
  });

  it('UT-FRONT-FILTER-04 : bornes de dates incohérentes : la date de fin est ignorée', () => {
    expect(parse('dueFrom=2026-12-20&dueTo=2026-12-10')).toEqual({ dueFrom: '2026-12-20' });
  });

  it('UT-FRONT-FILTER-05 : aller-retour URL → filtres → URL stable et sans valeurs vides', () => {
    const qs = 'status=DONE&assigneeId=none&q=d%C3%A9mo&sort=-priority&page=3';
    expect(filtersToSearchParams(parse(qs)).toString()).toBe(qs);
    expect(filtersToSearchParams({ q: '', status: undefined, page: 1 }).toString()).toBe('');
  });

  it('UT-FRONT-FILTER-06 : changer un filtre revient à la page 1 ; changer de page la conserve', () => {
    expect(updateFilters({ status: 'TODO', page: 4 }, { priority: 'LOW' })).toEqual({
      status: 'TODO',
      priority: 'LOW',
    });
    expect(updateFilters({ status: 'TODO', page: 4 }, { page: 5 })).toEqual({
      status: 'TODO',
      page: 5,
    });
  });

  it('UT-FRONT-FILTER-07 : compte les filtres actifs, sans le tri ni la page', () => {
    expect(countActiveFilters({ status: 'TODO', q: 'x', sort: 'dueDate', page: 2 })).toBe(2);
    expect(countActiveFilters({})).toBe(0);
  });
});

describe('UT-FRONT-API : utilitaires', () => {
  it('UT-FRONT-API-01 : toQueryString ignore les valeurs vides', () => {
    expect(toQueryString({ status: 'TODO', q: '', pageSize: 20, overdue: false })).toBe(
      '?status=TODO&pageSize=20&overdue=false',
    );
    expect(toQueryString({})).toBe('');
  });

  it('UT-FRONT-API-02 : formatDueDate affiche la date en français, sans décalage de fuseau', () => {
    expect(formatDueDate('2026-12-31')).toBe('31 déc. 2026');
    expect(formatDueDate('2027-01-01')).toBe('1 janv. 2027');
  });

  it('UT-FRONT-API-03 : errorMessage traduit les erreurs courantes', () => {
    expect(errorMessage(new ApiError(401, 'UNAUTHORIZED', 'x'))).toMatch(/pas connecté/);
    expect(errorMessage(new ApiError(404, 'NOT_FOUND', 'x'))).toMatch(/n’existe plus/);
    expect(
      errorMessage(new ApiError(403, 'FORBIDDEN', 'Vous ne pouvez pas supprimer cette tâche')),
    ).toBe('Vous ne pouvez pas supprimer cette tâche');
    expect(errorMessage(new Error('boom'))).toBe('Une erreur inattendue est survenue.');
  });

  it('UT-FRONT-API-04 : fieldErrorsFrom indexe les erreurs de validation par champ', () => {
    const error = new ApiError(400, 'VALIDATION_ERROR', 'Données invalides', [
      { field: 'title', message: 'Le titre est obligatoire' },
      { field: 'title', message: 'second message ignoré' },
      { field: 'dueDate', message: 'Date invalide' },
    ]);
    expect(fieldErrorsFrom(error)).toEqual({
      title: 'Le titre est obligatoire',
      dueDate: 'Date invalide',
    });
    expect(fieldErrorsFrom(new Error('x'))).toEqual({});
  });
});
