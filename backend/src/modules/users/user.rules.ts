import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { AppError } from '../../utils/AppError';

/** Règles des comptes : fonctions PURES, testées unitairement. */

export const USER_SEARCH_MIN_LENGTH = 2;
export const USER_SEARCH_LIMIT = 10;

/** PostgreSQL refuse l'octet nul dans un texte : sans ce contrôle, la requête finirait en 500. */
const hasNoNullByte = (value: string) => !value.includes('\0');

/** GET /api/users?search=… */
export const userSearchQuerySchema = z.object({
  search: z
    .string({ error: 'La recherche est obligatoire' })
    .trim()
    .min(
      USER_SEARCH_MIN_LENGTH,
      `La recherche doit contenir au moins ${USER_SEARCH_MIN_LENGTH} caractères`,
    )
    .max(100, 'La recherche doit contenir au plus 100 caractères')
    .refine(hasNoNullByte, 'La recherche contient un caractère interdit'),
});

/** Refuse (400) un nom contenant un octet nul, que nameSchema laisse passer. */
export function assertStorableName(name: string | undefined): void {
  if (name === undefined || hasNoNullByte(name)) return;
  throw new AppError(400, 'VALIDATION_ERROR', 'Données invalides', [
    { field: 'name', message: 'Le nom contient un caractère interdit' },
  ]);
}

/**
 * Échappe les jokers de LIKE. Prisma ne le fait pas pour `contains` : sans cela,
 * chercher « % » ou « __ » renverrait tous les utilisateurs.
 */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&');
}

/**
 * Traduit la violation de la contrainte d'unicité sur l'e-mail en 409. On s'appuie sur la base
 * plutôt que sur une vérification préalable : deux requêtes simultanées la passeraient toutes les deux.
 */
export function toEmailConflict(error: unknown): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return AppError.conflict('Cette adresse e-mail est déjà utilisée');
  }
  return error;
}
