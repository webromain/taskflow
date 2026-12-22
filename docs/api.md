# API TaskFlow

> **Contrat entre Nicolas et Romain.** Les schémas de validation et les types de réponse sont définis dans `shared/src/schemas/`, qui fait foi. Ce document les résume.
> Toute modification passe par une petite PR relue par l'autre.

- Base : `http://localhost:4000/api` (en dev, le front passe par le proxy Vite sur `/api`)
- Format : JSON (`Content-Type: application/json`), corps limité à 100 ko
- Dates : `AAAA-MM-JJ` pour les échéances et dates de fin, ISO 8601 (`2026-12-09T10:00:00.000Z`) pour `createdAt` / `updatedAt`. « Aujourd’hui » (retard, échéance proche) est la date UTC du serveur
- Statut : ✅ implémenté · 🚧 à faire (propriétaire entre parenthèses)

---

## Authentification

- À la connexion ou à l'inscription, le serveur pose un cookie **`taskflow_session`** contenant un JWT (HS256, valable 7 jours). Le cookie est `HttpOnly`, `SameSite=Strict`, et `Secure` en production.
- Le navigateur le renvoie automatiquement (`credentials: 'include'`, déjà géré par `apiFetch`).
- Routes protégées (`/users`, `/projects`, `/tasks`, `/dashboard`) : sans session valide, réponse **401**. ✅ Le middleware `requireAuth` est en place.
- Une session dont l'utilisateur a été supprimé est refusée.

## Format des erreurs

Toutes les erreurs ont la même forme :

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Données invalides",
    "details": [{ "field": "title", "message": "Le titre est obligatoire" }]
  }
}
```

| HTTP | `code` | Quand |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Corps ou query invalide (schéma Zod). `details` indique chaque champ en erreur |
| 400 | `INVALID_JSON` | JSON mal formé |
| 400 | `BAD_REQUEST` | Règle métier (ex. responsable non membre du projet) |
| 401 | `UNAUTHORIZED` | Pas connecté, session invalide ou expirée, identifiants incorrects |
| 403 | `FORBIDDEN` | Connecté mais action interdite (ex. un MEMBER veut supprimer le projet) |
| 404 | `NOT_FOUND` | Ressource inexistante **ou non visible par l'utilisateur** (on ne révèle pas son existence) |
| 409 | `CONFLICT` | E-mail déjà utilisé, membre déjà présent, retrait du dernier admin |
| 413 | `PAYLOAD_TOO_LARGE` | Corps supérieur à 100 ko |
| 429 | `TOO_MANY_REQUESTS` | Trop de tentatives de connexion |
| 500 | `INTERNAL_ERROR` | Erreur inattendue (aucun détail technique renvoyé) |

**Convention dans les contrôleurs :** `const data = createTaskSchema.parse(req.body)`. En cas d'échec, la `ZodError` est transformée automatiquement en 400 `VALIDATION_ERROR`. Les erreurs métier passent par `throw AppError.forbidden()`, `AppError.notFound()`, `AppError.conflict('…')`, etc.

---

## Santé

| | Route | Réponse |
|---|---|---|
| ✅ | `GET /health` | `200 { status: "ok", db: "up", timestamp }` ou `503 { status: "degraded", db: "down", … }` |

## Auth (Nicolas) : routes publiques

| | Route | Corps | Réponses |
|---|---|---|---|
| 🚧 | `POST /auth/register` | `registerSchema` : `{ name, email, password }` | **201** `AuthResponse` + cookie · 400 · 409 e-mail déjà utilisé |
| 🚧 | `POST /auth/login` | `loginSchema` : `{ email, password }` | **200** `AuthResponse` + cookie · 400 · **401 « Email ou mot de passe incorrect »** (message identique quelle que soit l'erreur) · 429 |
| 🚧 | `POST /auth/logout` | — | **204**, cookie supprimé |
| 🚧 | `GET /auth/me` | — | **200** `AuthResponse` · 401 |

Règles : e-mail normalisé (minuscules, sans espaces) et unique. Mot de passe de 8 à 72 caractères, avec au moins une lettre et un chiffre. Le mot de passe est stocké hashé avec bcrypt et `passwordHash` n'est **jamais** renvoyé.

```ts
interface PublicUser { id: string; name: string; email: string; createdAt: string }
interface AuthResponse { user: PublicUser }
```

## Utilisateurs (Nicolas) : routes protégées

| | Route | Corps / query | Réponses |
|---|---|---|---|
| 🚧 | `PATCH /users/me` | `updateProfileSchema` : `{ name?, email?, currentPassword?, newPassword? }` | **200** `AuthResponse` · 400 · 401 mot de passe actuel incorrect · 409 e-mail pris |
| 🚧 | `GET /users?search=ali` | `search` : 2 caractères minimum, sur le nom ou l'e-mail | **200** `UserSummary[]` (10 maximum) |

## Projets (Nicolas) : routes protégées

| | Route | Corps | Réponses | Droits |
|---|---|---|---|---|
| 🚧 | `GET /projects` | — | **200** `ProjectDto[]` (mes projets) | membre |
| 🚧 | `POST /projects` | `createProjectSchema` : `{ name, description?, endDate? }` | **201** `ProjectDto` | connecté (devient ADMIN) |
| 🚧 | `GET /projects/:id` | — | **200** `ProjectDetailDto` · 404 | membre |
| 🚧 | `PATCH /projects/:id` | `updateProjectSchema` | **200** `ProjectDto` · 403 · 404 | ADMIN |
| 🚧 | `DELETE /projects/:id` | — | **204** (supprime aussi ses tâches) · 403 · 404 | ADMIN |

Les tâches d'un projet s'obtiennent avec `GET /tasks?projectId=:id`.

```ts
interface ProjectDto {
  id: string; name: string; description: string | null; endDate: string | null;
  myRole: 'ADMIN' | 'MEMBER'; memberCount: number;
  taskCounts: { TODO: number; IN_PROGRESS: number; DONE: number };
  createdAt: string; updatedAt: string;
}
interface ProjectDetailDto extends ProjectDto { members: MemberDto[] }
```

## Membres (Nicolas) : routes protégées

| | Route | Corps | Réponses | Droits |
|---|---|---|---|---|
| 🚧 | `GET /projects/:id/members` | — | **200** `MemberDto[]` | membre |
| 🚧 | `POST /projects/:id/members` | `addMemberSchema` : `{ email, role? = MEMBER }` | **201** `MemberDto` · 404 utilisateur inconnu · 409 déjà membre | ADMIN |
| 🚧 | `PATCH /projects/:id/members/:userId` | `updateMemberRoleSchema` : `{ role }` | **200** `MemberDto` · 409 dernier admin | ADMIN |
| 🚧 | `DELETE /projects/:id/members/:userId` | — | **204** · 409 dernier admin | ADMIN (ou soi-même pour quitter) |

```ts
interface MemberDto { userId: string; name: string; email: string; role: 'ADMIN' | 'MEMBER'; joinedAt: string }
```

✅ Fonctions disponibles pour tout le monde : `getProjectRole`, `isProjectMember`, `isProjectAdmin` (`backend/src/modules/projects/project.policy.ts`).

## Tâches (Romain) : routes protégées

| | Route | Corps / query | Réponses |
|---|---|---|---|
| ✅ | `GET /tasks` | `taskQuerySchema` (voir ci-dessous) | **200** `Paginated<TaskDto>` · 400 |
| ✅ | `POST /tasks` | `createTaskSchema` | **201** `TaskDto` · 400 · 403 (projet dont on n'est pas membre) |
| ✅ | `GET /tasks/:id` | — | **200** `TaskDto` · 404 |
| ✅ | `PATCH /tasks/:id` | `updateTaskSchema` (au moins un champ) | **200** `TaskDto` · 400 · 403 · 404 |
| ✅ | `DELETE /tasks/:id` | — | **204** · 403 · 404 |

**Corps de création :** `{ title, description?, priority? = NORMAL, status? = TODO, dueDate?, projectId?, assigneeId? }`. Les champs inconnus (`creatorId`…) sont refusés.

**Visibilité :** ✅ `accessibleTasksWhere(userId)` (`backend/src/modules/tasks/task.access.ts`) rend une tâche visible pour son créateur, son responsable et les membres de son projet. Une tâche hors de ce périmètre renvoie **404**.

**Droits :**

| Action | Tâche personnelle (sans projet) | Tâche de projet |
|---|---|---|
| Voir | créateur, responsable | membres du projet |
| Modifier | créateur, responsable | créateur, responsable, ADMIN |
| Supprimer | créateur | créateur, ADMIN |
| Assigner à | soi-même uniquement | un **membre** du projet (sinon 400) |

**Filtres `GET /tasks`** (tous facultatifs, **combinés en ET**) :

| Paramètre | Valeurs | Effet |
|---|---|---|
| `status` | `TODO` \| `IN_PROGRESS` \| `DONE` | |
| `priority` | `LOW` \| `NORMAL` \| `HIGH` | |
| `projectId` | id | un projet non accessible donne une liste vide |
| `assigneeId` | id \| `me` \| `none` | `none` = tâches sans responsable |
| `dueFrom`, `dueTo` | `AAAA-MM-JJ` | bornes incluses, 400 si `dueFrom > dueTo` |
| `overdue` | `true` \| `false` | en retard = échéance passée et statut ≠ DONE |
| `q` | texte (100 caractères max) | recherche dans le titre, insensible à la casse |
| `sort` | `dueDate`, `priority`, `createdAt`, `updatedAt`, préfixe `-` pour décroissant | défaut `-updatedAt` |
| `page`, `pageSize` | 1… / 1 à 100 | défaut 1 / 20 |

```ts
interface TaskDto {
  id: string; title: string; description: string | null;
  priority: 'LOW' | 'NORMAL' | 'HIGH'; status: 'TODO' | 'IN_PROGRESS' | 'DONE';
  dueDate: string | null;          // AAAA-MM-JJ
  isOverdue: boolean;              // échéance < aujourd'hui ET statut ≠ DONE
  isDueSoon: boolean;              // échéance dans les 3 prochains jours ET statut ≠ DONE
  project: { id: string; name: string } | null;
  creator: UserSummary; assignee: UserSummary | null;
  createdAt: string; updatedAt: string;   // updatedAt = date de dernière modification
}
interface Paginated<T> { items: T[]; total: number; page: number; pageSize: number }
interface UserSummary { id: string; name: string; email: string }
```

## Tableau de bord (Nicolas) : route protégée

| | Route | Réponse |
|---|---|---|
| 🚧 | `GET /dashboard` | **200** `DashboardDto` |

Calculé sur le même périmètre que `GET /tasks`, avec `accessibleTasksWhere`.

✅ Briques réutilisables (`backend/src/modules/tasks/`) pour rester cohérent avec `GET /tasks` :

| Fonction | Fichier | Rôle |
|---|---|---|
| `overdueWhere(today)` / `dueSoonWhere(today)` | `task.query.ts` | conditions Prisma « en retard » / « échéance proche » |
| `taskDtoInclude`, `toTaskDto(task, today)` | `task.dto.ts` | `include` Prisma et conversion en `TaskDto` |
| `todayDateOnly()` | `task.rules.ts` | date du jour `AAAA-MM-JJ` (UTC) |

```ts
const today = todayDateOnly();
const where = { AND: [accessibleTasksWhere(userId), overdueWhere(today)] };
const tasks = await prisma.task.findMany({ where, include: taskDtoInclude, orderBy: { dueDate: 'asc' } });
const overdue = tasks.map((t) => toTaskDto(t, today));
```

```ts
interface DashboardDto {
  counts: { TODO: number; IN_PROGRESS: number; DONE: number };
  overdue: TaskDto[];   // triées par échéance croissante
  dueSoon: TaskDto[];
}
```

---

## Outils de test disponibles (`backend/tests/helpers/`)

| Fichier | Contenu |
|---|---|
| `app.ts` | `makeTestApp()` : l'application configurée pour les tests |
| `auth.ts` | `authCookieFor(user)` : cookie de session sans passer par `/auth/login` |
| `db.ts` | `resetDatabase()` : vide toutes les tables (à mettre dans un `beforeEach`) |
| `factories.ts` | `createUser()`, `createProject(owner)`, `addMember()`, `createTask(creator, {...})`, `daysFromToday(n)` |

```ts
beforeEach(resetDatabase);

it('IT-TASK-01 : crée une tâche', async () => {
  const alice = await createUser();
  const res = await request(makeTestApp())
    .post('/api/tasks')
    .set('Cookie', await authCookieFor(alice))
    .send({ title: 'Écrire le rapport' });
  expect(res.status).toBe(201);
});
```
