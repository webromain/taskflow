import { z } from 'zod';
import { PROJECT_ROLES, type ProjectRole, type TaskStatus } from '../constants';
import { emailSchema } from './auth';
import { AT_LEAST_ONE_FIELD_MESSAGE, atLeastOneField, dateOnlySchema } from './common';

export const projectRoleSchema = z.enum(PROJECT_ROLES, { error: 'Rôle invalide' });

const projectFields = z.object({
  name: z
    .string({ error: 'Le nom du projet est obligatoire' })
    .trim()
    .min(1, 'Le nom du projet est obligatoire')
    .max(100, 'Le nom du projet doit contenir au plus 100 caractères'),
  description: z
    .string()
    .trim()
    .max(1000, 'La description doit contenir au plus 1000 caractères')
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  endDate: dateOnlySchema.nullable().optional(),
});

/** POST /api/projects */
export const createProjectSchema = projectFields.strict();
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

/** PATCH /api/projects/:id */
export const updateProjectSchema = projectFields
  .partial()
  .strict()
  .refine(atLeastOneField, { message: AT_LEAST_ONE_FIELD_MESSAGE });
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

/** POST /api/projects/:id/members : on invite un utilisateur existant par son e-mail. */
export const addMemberSchema = z
  .object({
    email: emailSchema,
    role: projectRoleSchema.default('MEMBER'),
  })
  .strict();
export type AddMemberInput = z.infer<typeof addMemberSchema>;

/** PATCH /api/projects/:id/members/:userId */
export const updateMemberRoleSchema = z.object({ role: projectRoleSchema }).strict();
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;

export interface MemberDto {
  userId: string;
  name: string;
  email: string;
  role: ProjectRole;
  joinedAt: string;
}

/** Projet dans une liste (GET /api/projects). */
export interface ProjectDto {
  id: string;
  name: string;
  description: string | null;
  /** AAAA-MM-JJ ou null */
  endDate: string | null;
  /** Rôle de l'utilisateur connecté dans ce projet. */
  myRole: ProjectRole;
  memberCount: number;
  taskCounts: Record<TaskStatus, number>;
  createdAt: string;
  updatedAt: string;
}

/** Détail d'un projet (GET /api/projects/:id). Les tâches : GET /api/tasks?projectId=… */
export interface ProjectDetailDto extends ProjectDto {
  members: MemberDto[];
}
