import { describe, expect, it } from 'vitest';
import { addMemberSchema, createProjectSchema, updateMemberRoleSchema, updateProjectSchema } from '../src';

describe('Schémas projets', () => {
  it('UT-PROJ-01 : accepte un projet avec seulement un nom', () => {
    expect(createProjectSchema.parse({ name: 'Site vitrine' })).toEqual({ name: 'Site vitrine' });
  });

  it('UT-PROJ-02 : refuse un nom vide et un nom de 101 caractères', () => {
    expect(createProjectSchema.safeParse({ name: '' }).success).toBe(false);
    expect(createProjectSchema.safeParse({ name: 'a'.repeat(101) }).success).toBe(false);
  });

  it('UT-PROJ-03 : accepte une date de fin facultative au format AAAA-MM-JJ', () => {
    expect(createProjectSchema.safeParse({ name: 'P', endDate: '2027-01-03' }).success).toBe(true);
    expect(createProjectSchema.safeParse({ name: 'P', endDate: 'demain' }).success).toBe(false);
  });

  it('UT-PROJ-04 : refuse une mise à jour vide', () => {
    expect(updateProjectSchema.safeParse({}).success).toBe(false);
  });

  it('UT-PROJ-05 : ajoute un membre avec le rôle MEMBER par défaut et un e-mail normalisé', () => {
    expect(addMemberSchema.parse({ email: ' Bob@Test.fr ' })).toEqual({ email: 'bob@test.fr', role: 'MEMBER' });
  });

  it('UT-PROJ-06 : refuse un rôle inconnu', () => {
    expect(updateMemberRoleSchema.safeParse({ role: 'OWNER' }).success).toBe(false);
    expect(updateMemberRoleSchema.safeParse({ role: 'ADMIN' }).success).toBe(true);
  });
});
