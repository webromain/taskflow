import {
  addMemberSchema,
  apiErrorSchema,
  createProjectSchema,
  createTaskSchema,
  healthResponseSchema,
  loginSchema,
  PROJECT_ROLES,
  registerSchema,
  TASK_PRIORITIES,
  TASK_STATUSES,
  updateMemberRoleSchema,
  updateProfileSchema,
  updateProjectSchema,
  updateTaskSchema,
  type AuthResponse,
  type DashboardDto,
  type MemberDto,
  type Paginated,
  type ProjectDetailDto,
  type ProjectDto,
  type PublicUser,
  type TaskDto,
  type UserSummary,
} from '@taskflow/shared';
import { z } from 'zod';

/**
 * Schémas de la spécification OpenAPI (components.schemas).
 *
 * - Corps de requête : générés depuis les schémas zod que les routes utilisent pour valider.
 * - Réponses : décrites ici en zod. `satisfies z.ZodType<…>` fait échouer le typecheck si le type
 *   partagé (shared/src/schemas) gagne ou change un champ ; les tests IT-DOC vérifient en plus que
 *   les réponses réelles les respectent (strictObject : aucun champ en trop).
 */

const id = z.string().min(1);
const dateTime = z.iso.datetime();
const dateOnly = z.iso.date();
const count = z.number().int().min(0);
const role = z.enum(PROJECT_ROLES);

const userSummary = z.strictObject({
  id,
  name: z.string(),
  email: z.email(),
}) satisfies z.ZodType<UserSummary>;

const publicUser = z.strictObject({
  id,
  name: z.string(),
  email: z.email(),
  createdAt: dateTime,
}) satisfies z.ZodType<PublicUser>;

const authResponse = z.strictObject({ user: publicUser }) satisfies z.ZodType<AuthResponse>;

const statusCounts = z.strictObject({ TODO: count, IN_PROGRESS: count, DONE: count });

const project = z.strictObject({
  id,
  name: z.string(),
  description: z.string().nullable(),
  endDate: dateOnly.nullable(),
  myRole: role,
  memberCount: count,
  taskCounts: statusCounts,
  createdAt: dateTime,
  updatedAt: dateTime,
}) satisfies z.ZodType<ProjectDto>;

const member = z.strictObject({
  userId: id,
  name: z.string(),
  email: z.email(),
  role,
  joinedAt: dateTime,
}) satisfies z.ZodType<MemberDto>;

const projectDetail = project.extend({
  members: z.array(member),
}) satisfies z.ZodType<ProjectDetailDto>;

const task = z.strictObject({
  id,
  title: z.string(),
  description: z.string().nullable(),
  priority: z.enum(TASK_PRIORITIES),
  status: z.enum(TASK_STATUSES),
  dueDate: dateOnly.nullable(),
  isOverdue: z.boolean(),
  isDueSoon: z.boolean(),
  project: z.strictObject({ id, name: z.string() }).nullable(),
  creator: userSummary,
  assignee: userSummary.nullable(),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
  createdAt: dateTime,
  updatedAt: dateTime,
}) satisfies z.ZodType<TaskDto>;

const taskPage = z.strictObject({
  items: z.array(task),
  total: count,
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(100),
}) satisfies z.ZodType<Paginated<TaskDto>>;

const dashboard = z.strictObject({
  counts: statusCounts,
  overdue: z.array(task),
  dueSoon: z.array(task),
}) satisfies z.ZodType<DashboardDto>;

export const responseSchemas = {
  HealthResponse: healthResponseSchema,
  ApiErrorBody: apiErrorSchema,
  UserSummary: userSummary,
  PublicUser: publicUser,
  AuthResponse: authResponse,
  StatusCounts: statusCounts,
  ProjectDto: project,
  MemberDto: member,
  ProjectDetailDto: projectDetail,
  TaskDto: task,
  PaginatedTasks: taskPage,
  DashboardDto: dashboard,
};

export const requestSchemas = {
  RegisterInput: registerSchema,
  LoginInput: loginSchema,
  UpdateProfileInput: updateProfileSchema,
  CreateProjectInput: createProjectSchema,
  UpdateProjectInput: updateProjectSchema,
  AddMemberInput: addMemberSchema,
  UpdateMemberRoleInput: updateMemberRoleSchema,
  CreateTaskInput: createTaskSchema,
  UpdateTaskInput: updateTaskSchema,
};

export type ResponseSchemaName = keyof typeof responseSchemas;
export type RequestSchemaName = keyof typeof requestSchemas;
export type JsonSchema = Record<string, unknown>;

export const schemaRef = (name: ResponseSchemaName | RequestSchemaName) => ({
  $ref: `#/components/schemas/${name}`,
});

/** Mises à jour partielles : la règle « au moins un champ » est un refine, invisible en JSON Schema. */
const AT_LEAST_ONE_FIELD = new Set<string>([
  'UpdateProfileInput',
  'UpdateProjectInput',
  'UpdateTaskInput',
] satisfies RequestSchemaName[]);

type Override = NonNullable<Parameters<typeof z.toJSONSchema>[1]>['override'];

const override: Override = ({ jsonSchema, path }) => {
  // emailSchema normalise puis valide : la conversion ne garde que l'étape « chaîne », sans format.
  if (path.at(-1) === 'email') jsonSchema.format = 'email';
  // L'expression régulière des dates est illisible et redondante avec format: date.
  if (jsonSchema.format === 'date' || jsonSchema.format === 'date-time') delete jsonSchema.pattern;
  if (jsonSchema.format === 'email') delete jsonSchema.pattern;
  if (jsonSchema.maximum === Number.MAX_SAFE_INTEGER) delete jsonSchema.maximum;
};

/** Convertit un schéma d'entrée (corps ou query string) tel que le client doit l'envoyer. */
export function toInputJsonSchema(schema: z.ZodType): JsonSchema {
  return z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input', override }) as JsonSchema;
}

function convertAll(schemas: Record<string, z.ZodType>, io: 'input' | 'output') {
  const registry = z.registry<{ id: string }>();
  for (const [name, schema] of Object.entries(schemas)) registry.add(schema, { id: name });
  const converted = z.toJSONSchema(registry, {
    target: 'openapi-3.0',
    io,
    override,
    uri: (name) => `#/components/schemas/${name}`,
  }).schemas as Record<string, JsonSchema>;

  return Object.fromEntries(
    Object.entries(converted).map(
      ([name, { $id: _id, $schema: _schema, id: _name, ...schema }]) => [
        name,
        AT_LEAST_ONE_FIELD.has(name) ? { ...schema, minProperties: 1 } : schema,
      ],
    ),
  );
}

export function buildComponentSchemas(): Record<string, JsonSchema> {
  return {
    ...convertAll(requestSchemas, 'input'),
    ...convertAll(responseSchemas, 'output'),
  };
}
