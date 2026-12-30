import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { toPublicUser } from '../../src/modules/users/user.dto';
import {
  assertStorableName,
  escapeLike,
  toEmailConflict,
  userSearchQuerySchema,
} from '../../src/modules/users/user.rules';
import { AppError } from '../../src/utils/AppError';

const messages = (input: unknown) =>
  userSearchQuerySchema.safeParse(input).error?.issues.map((i) => i.message) ?? [];

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('erreur', { code, clientVersion: 'test' });

describe('UT-AUTH : règles des comptes', () => {
  it('UT-AUTH-16 : toPublicUser ne recopie que les champs publics', () => {
    const row = {
      id: 'u1',
      name: 'Alice',
      email: 'alice@test.fr',
      createdAt: new Date('2026-12-01T10:00:00.000Z'),
      passwordHash: 'secret',
    };
    expect(toPublicUser(row)).toEqual({
      id: 'u1',
      name: 'Alice',
      email: 'alice@test.fr',
      createdAt: '2026-12-01T10:00:00.000Z',
    });
  });

  it.each([
    ['100%', '100\\%'],
    ['jean_marc', 'jean\\_marc'],
    ['a\\b', 'a\\\\b'],
    ['alice', 'alice'],
  ])('UT-AUTH-17 : escapeLike(« %s ») = « %s »', (text, expected) => {
    expect(escapeLike(text)).toBe(expected);
  });

  it('UT-AUTH-18 : la recherche exige 2 caractères après suppression des espaces (limite)', () => {
    const tooShort = 'La recherche doit contenir au moins 2 caractères';
    expect(messages({ search: 'a' })).toEqual([tooShort]);
    expect(messages({ search: ' a ' })).toEqual([tooShort]);
    expect(userSearchQuerySchema.parse({ search: ' al ' })).toEqual({ search: 'al' });
  });

  it('UT-AUTH-19 : la recherche accepte 100 caractères et refuse 101 (limite)', () => {
    expect(messages({ search: 'a'.repeat(100) })).toEqual([]);
    expect(messages({ search: 'a'.repeat(101) })).toHaveLength(1);
  });

  it('UT-AUTH-20 : la recherche est obligatoire et unique', () => {
    expect(messages({})).toEqual(['La recherche est obligatoire']);
    expect(messages({ search: ['al', 'bo'] })).toEqual(['La recherche est obligatoire']);
  });

  it('UT-AUTH-21 : un octet nul est refusé (400) avant d’atteindre PostgreSQL', () => {
    expect(messages({ search: 'al\0ice' })).toEqual([
      'La recherche contient un caractère interdit',
    ]);
    expect(() => assertStorableName('Al\0ice')).toThrow(
      expect.objectContaining({ status: 400, code: 'VALIDATION_ERROR' }),
    );
    expect(() => assertStorableName('Alice')).not.toThrow();
    expect(() => assertStorableName(undefined)).not.toThrow();
  });

  it('UT-AUTH-22 : toEmailConflict ne traduit que la violation d’unicité (P2002)', () => {
    const conflict = toEmailConflict(prismaError('P2002'));
    expect(conflict).toBeInstanceOf(AppError);
    expect(conflict).toMatchObject({ status: 409, code: 'CONFLICT' });

    for (const other of [prismaError('P2025'), new Error('panne')]) {
      expect(toEmailConflict(other)).toBe(other);
    }
  });
});
