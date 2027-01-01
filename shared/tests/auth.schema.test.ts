import { describe, expect, it } from 'vitest';
import { loginSchema, registerFormSchema, registerSchema, updateProfileSchema } from '../src';

const valid = { name: 'Alice Martin', email: 'alice@example.com', password: 'Motdepasse1' };

const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((i) => i.message) ?? [];

describe('registerSchema', () => {
  it('UT-AUTH-01 : accepte des données valides', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("UT-AUTH-02 : normalise l'e-mail (espaces, majuscules)", () => {
    const result = registerSchema.parse({ ...valid, email: '  Alice@Example.COM ' });
    expect(result.email).toBe('alice@example.com');
  });

  it.each(['alice', 'alice@', '@example.com', 'alice@example', 'alice example@x.fr'])(
    "UT-AUTH-03 : refuse l'e-mail mal formé « %s »",
    (email) => {
      const result = registerSchema.safeParse({ ...valid, email });
      expect(result.success).toBe(false);
      expect(messages(result)).toContain("Format d'adresse e-mail invalide");
    },
  );

  it('UT-AUTH-04 : refuse un mot de passe de 7 caractères et accepte 8 (limite)', () => {
    expect(registerSchema.safeParse({ ...valid, password: 'abcdef1' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: 'abcdefg1' }).success).toBe(true);
  });

  it('UT-AUTH-05 : exige au moins une lettre et un chiffre', () => {
    expect(messages(registerSchema.safeParse({ ...valid, password: '12345678' }))).toContain(
      'Le mot de passe doit contenir au moins une lettre',
    );
    expect(messages(registerSchema.safeParse({ ...valid, password: 'abcdefgh' }))).toContain(
      'Le mot de passe doit contenir au moins un chiffre',
    );
  });

  it('UT-AUTH-06 : refuse un mot de passe de plus de 72 caractères (limite bcrypt)', () => {
    expect(registerSchema.safeParse({ ...valid, password: 'a1'.repeat(36) }).success).toBe(true);
    expect(registerSchema.safeParse({ ...valid, password: 'a1'.repeat(36) + 'x' }).success).toBe(false);
  });

  it('SEC-29 : la limite de 72 porte aussi sur les octets (accents, emojis), que bcrypt tronquerait', () => {
    const tooLong = 'Le mot de passe est trop long (72 octets au plus : les accents et les emojis comptent double ou plus)';
    const check = (password: string) => messages(registerSchema.safeParse({ ...valid, password }));

    // « é » = 2 octets : 2 + 35 × 2 = 72 octets acceptés, un de plus refusé.
    expect(check('a1' + 'é'.repeat(35))).toEqual([]);
    expect(check('a1x' + 'é'.repeat(35))).toEqual([tooLong]);
    // Emoji = 4 octets.
    expect(check('a1xx' + '🔒'.repeat(17))).toEqual([]);
    expect(check('a1xxx' + '🔒'.repeat(17))).toEqual([tooLong]);
    // Trop long en caractères : le message habituel, seul.
    expect(check('a1' + 'é'.repeat(71))).toEqual([
      'Le mot de passe doit contenir au plus 72 caractères',
    ]);
  });

  it('UT-AUTH-07 : refuse un nom vide ou réduit à des espaces', () => {
    expect(registerSchema.safeParse({ ...valid, name: '   ' }).success).toBe(false);
  });

  it('UT-AUTH-08 : signale tous les champs manquants', () => {
    const result = registerSchema.safeParse({});
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0])).toEqual(['name', 'email', 'password']);
  });
});

describe('registerFormSchema', () => {
  it('UT-AUTH-09 : refuse une confirmation de mot de passe différente', () => {
    const result = registerFormSchema.safeParse({ ...valid, confirmPassword: 'Autre1234' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ['confirmPassword'],
      message: 'Les mots de passe ne correspondent pas',
    });
  });
});

describe('loginSchema', () => {
  it("UT-AUTH-10 : n'applique pas les règles de complexité au login", () => {
    expect(loginSchema.safeParse({ email: 'a@b.fr', password: 'x' }).success).toBe(true);
  });

  it('UT-AUTH-11 : refuse un mot de passe vide', () => {
    expect(messages(loginSchema.safeParse({ email: 'a@b.fr', password: '' }))).toContain(
      'Le mot de passe est obligatoire',
    );
  });
});

describe('updateProfileSchema', () => {
  it('UT-AUTH-12 : accepte la modification du seul nom', () => {
    expect(updateProfileSchema.safeParse({ name: 'Bob' }).success).toBe(true);
  });

  it('UT-AUTH-13 : refuse un objet vide', () => {
    expect(updateProfileSchema.safeParse({}).success).toBe(false);
  });

  it('UT-AUTH-14 : exige le mot de passe actuel pour en définir un nouveau', () => {
    const result = updateProfileSchema.safeParse({ newPassword: 'Nouveau123' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['currentPassword']);
  });

  it('UT-AUTH-15 : refuse les champs non prévus (mass assignment)', () => {
    const result = updateProfileSchema.safeParse({ name: 'Bob', passwordHash: 'x', id: 'autre' });
    expect(result.success).toBe(false);
  });
});
