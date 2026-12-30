import { z } from 'zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../constants';
import { AT_LEAST_ONE_FIELD_MESSAGE, atLeastOneField } from './common';

/** E-mail normalisé : espaces retirés, minuscules. */
export const emailSchema = z
  .string({ error: "L'adresse e-mail est obligatoire" })
  .trim()
  .toLowerCase()
  .min(1, "L'adresse e-mail est obligatoire")
  .max(254, "L'adresse e-mail est trop longue")
  .pipe(z.email({ error: "Format d'adresse e-mail invalide" }));

const utf8Length = (text: string) => new TextEncoder().encode(text).length;

/** Règles de mot de passe (inscription, changement de mot de passe). */
export const passwordSchema = z
  .string({ error: 'Le mot de passe est obligatoire' })
  .min(PASSWORD_MIN_LENGTH, `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères`)
  .max(PASSWORD_MAX_LENGTH, `Le mot de passe doit contenir au plus ${PASSWORD_MAX_LENGTH} caractères`)
  // bcrypt compte en octets : « é » en vaut 2, un emoji 4. Au-delà, la fin serait ignorée en silence.
  // Un texte trop long en caractères est déjà signalé par la règle précédente.
  .refine((password) => password.length > PASSWORD_MAX_LENGTH || utf8Length(password) <= PASSWORD_MAX_LENGTH, {
    message: `Le mot de passe est trop long (${PASSWORD_MAX_LENGTH} octets au plus : les accents et les emojis comptent double ou plus)`,
  })
  .regex(/[A-Za-z]/, 'Le mot de passe doit contenir au moins une lettre')
  .regex(/[0-9]/, 'Le mot de passe doit contenir au moins un chiffre');

export const nameSchema = z
  .string({ error: 'Le nom est obligatoire' })
  .trim()
  .min(2, 'Le nom doit contenir au moins 2 caractères')
  .max(50, 'Le nom doit contenir au plus 50 caractères');

/** POST /api/auth/register */
export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

/** Formulaire d'inscription côté front (ajoute la confirmation du mot de passe). */
export const registerFormSchema = registerSchema
  .extend({ confirmPassword: z.string() })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas',
    path: ['confirmPassword'],
  });
export type RegisterFormInput = z.infer<typeof registerFormSchema>;

/**
 * POST /api/auth/login
 * Pas de règle de complexité ici : on vérifie seulement la présence des champs.
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: 'Le mot de passe est obligatoire' }).min(1, 'Le mot de passe est obligatoire'),
});
export type LoginInput = z.infer<typeof loginSchema>;

/** PATCH /api/users/me */
export const updateProfileSchema = z
  .object({
    name: nameSchema.optional(),
    email: emailSchema.optional(),
    currentPassword: z.string().min(1, 'Le mot de passe actuel est obligatoire').optional(),
    newPassword: passwordSchema.optional(),
  })
  .strict()
  .refine(atLeastOneField, { message: AT_LEAST_ONE_FIELD_MESSAGE })
  .refine((data) => !data.newPassword || !!data.currentPassword, {
    message: 'Le mot de passe actuel est obligatoire pour en définir un nouveau',
    path: ['currentPassword'],
  });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

/** Utilisateur renvoyé par l'API (jamais de passwordHash). */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

/** Réponse de register / login / me. */
export interface AuthResponse {
  user: PublicUser;
}
