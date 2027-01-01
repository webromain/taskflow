import { z } from 'zod';
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TITLE_MAX_LENGTH,
  type TaskPriority,
  type TaskStatus,
} from '../constants';
import {
  AT_LEAST_ONE_FIELD_MESSAGE,
  atLeastOneField,
  dateOnlySchema,
  idSchema,
  paginationQuerySchema,
  type UserSummary,
} from './common';

export const taskStatusSchema = z.enum(TASK_STATUSES, { error: 'Statut invalide' });
export const taskPrioritySchema = z.enum(TASK_PRIORITIES, { error: 'Priorité invalide' });

const titleSchema = z
  .string({ error: 'Le titre est obligatoire' })
  .trim()
  .min(1, 'Le titre est obligatoire')
  .max(TASK_TITLE_MAX_LENGTH, `Le titre doit contenir au plus ${TASK_TITLE_MAX_LENGTH} caractères`);

/** Chaîne vide → null, pour que « effacer la description » soit possible depuis un formulaire. */
const descriptionSchema = z
  .string()
  .trim()
  .max(TASK_DESCRIPTION_MAX_LENGTH, `La description doit contenir au plus ${TASK_DESCRIPTION_MAX_LENGTH} caractères`)
  .transform((v) => (v === '' ? null : v))
  .nullable();

/** Champs modifiables d'une tâche (sans valeurs par défaut). */
const taskFields = z.object({
  title: titleSchema,
  description: descriptionSchema.optional(),
  priority: taskPrioritySchema.optional(),
  status: taskStatusSchema.optional(),
  dueDate: dateOnlySchema.nullable().optional(),
  projectId: idSchema.nullable().optional(),
  assigneeId: idSchema.nullable().optional(),
});

/** POST /api/tasks */
export const createTaskSchema = taskFields.strict().extend({
  priority: taskPrioritySchema.default('NORMAL'),
  status: taskStatusSchema.default('TODO'),
});
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

/** PATCH /api/tasks/:id (tous les champs facultatifs, au moins un requis) */
export const updateTaskSchema = taskFields
  .partial()
  .strict()
  .refine(atLeastOneField, { message: AT_LEAST_ONE_FIELD_MESSAGE });
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const TASK_SORTS = [
  'dueDate',
  '-dueDate',
  'priority',
  '-priority',
  'createdAt',
  '-createdAt',
  'updatedAt',
  '-updatedAt',
] as const;
export type TaskSort = (typeof TASK_SORTS)[number];

const booleanQuery = z
  .enum(['true', 'false'], { error: 'Valeur attendue : true ou false' })
  .transform((v) => v === 'true');

/**
 * GET /api/tasks : tous les filtres sont facultatifs et COMBINÉS EN « ET ».
 * assigneeId accepte un identifiant, "me" (moi) ou "none" (non assignée).
 */
export const taskQuerySchema = paginationQuerySchema
  .extend({
    status: taskStatusSchema.optional(),
    priority: taskPrioritySchema.optional(),
    projectId: idSchema.optional(),
    assigneeId: idSchema.optional(),
    dueFrom: dateOnlySchema.optional(),
    dueTo: dateOnlySchema.optional(),
    overdue: booleanQuery.optional(),
    q: z.string().trim().max(100, 'La recherche doit contenir au plus 100 caractères').optional(),
    sort: z.enum(TASK_SORTS, { error: 'Tri invalide' }).default('-updatedAt'),
  })
  .refine((f) => !f.dueFrom || !f.dueTo || f.dueFrom <= f.dueTo, {
    message: 'La date de début doit être antérieure ou égale à la date de fin',
    path: ['dueTo'],
  });
export type TaskQuery = z.infer<typeof taskQuerySchema>;

/** Tâche renvoyée par l'API. */
export interface TaskDto {
  id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  /** AAAA-MM-JJ ou null */
  dueDate: string | null;
  /** Calculés par le serveur : échéance passée / dans les DUE_SOON_DAYS jours, et statut ≠ DONE. */
  isOverdue: boolean;
  isDueSoon: boolean;
  project: { id: string; name: string } | null;
  creator: UserSummary;
  assignee: UserSummary | null;
  /** Droits de l'utilisateur connecté, calculés par le serveur : l'interface masque les actions interdites. */
  canEdit: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}
