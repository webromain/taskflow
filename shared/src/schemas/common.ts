import { z } from 'zod';

/** Identifiant d'entité (cuid généré par Prisma). */
export const idSchema = z.string().trim().min(1, 'Identifiant invalide');

/** Date sans heure au format AAAA-MM-JJ (échéances, dates de fin de projet). */
export const dateOnlySchema = z.iso.date({ error: 'Date invalide (format attendu : AAAA-MM-JJ)' });

/** Pagination commune aux listes : ?page=1&pageSize=20 */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'La page doit être ≥ 1').default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1, 'pageSize doit être ≥ 1')
    .max(100, 'pageSize doit être ≤ 100')
    .default(20),
});

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Utilisateur tel qu'affiché dans une tâche, une liste de membres, etc. */
export interface UserSummary {
  id: string;
  name: string;
  email: string;
}

/** Vérifie qu'un objet de mise à jour contient au moins un champ. */
export const atLeastOneField = (value: Record<string, unknown>) =>
  Object.values(value).some((v) => v !== undefined);
export const AT_LEAST_ONE_FIELD_MESSAGE = 'Au moins un champ doit être modifié';
