# API TaskFlow

> **Contrat entre Nicolas et Romain.** Les schémas de validation et les types de réponse sont définis dans `shared/src/schemas/`, qui fait foi. Ce document les résume.
> Toute modification passe par une petite PR relue par l'autre.

**Documentation interactive : [http://localhost:4000/api/docs](http://localhost:4000/api/docs)** (Swagger UI, « Try it out » pour essayer chaque route). Spécification OpenAPI 3 brute : [`/api/docs/openapi.json`](http://localhost:4000/api/docs/openapi.json). Elle détaille les schémas, les exemples et tous les codes d'erreur de chaque route ; ce document explique les règles.

- Base : `http://localhost:4000/api` (en dev, le front passe par le proxy Vite sur `/api`)
- Format : JSON (`Content-Type: application/json`), corps limité à 100 ko
- Dates : `AAAA-MM-JJ` pour les échéances et dates de fin, ISO 8601 (`2026-12-09T10:00:00.000Z`) pour `createdAt` / `updatedAt`. « Aujourd’hui » (retard, échéance proche) est la date UTC du serveur
- Statut : ✅ implémenté · 🚧 à faire (propriétaire entre parenthèses). Toutes les routes ci-dessous sont livrées

---

## Authentification

- À la connexion ou à l'inscription, le serveur pose un cookie **`taskflow_session`** contenant un JWT (HS256, valable 7 jours). Le cookie est `HttpOnly`, `SameSite=Strict`, et `Secure` en production.
- Le navigateur le renvoie automatiquement (`credentials: 'include'`, déjà géré par `apiFetch`).
- Routes protégées (`/users`, `/projects`, `/tasks`, `/dashboard`, et `/auth/me`) : sans session valide, réponse **401**. ✅ Le middleware `requireAuth` est en place.
- Une session dont l'utilisateur a été supprimé est refusée.

## Format des erreurs

Toutes les erreurs ont la même forme (`details` est facultatif : il indique les champs en cause quand il y en a) :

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
| 400 | `VALIDATION_ERROR` | Corps ou query invalide (schéma Zod). `details` indique chaque champ en erreur. Vaut aussi pour un octet nul (`\0`) dans l'URL, la query ou le corps |
| 400 | `INVALID_JSON` | JSON mal formé |
| 400 | `BAD_REQUEST` | Règle métier (responsable non autorisé : `details` sur `assigneeId`), ou URL mal encodée (ex. `/tasks/%zz`) |
| 401 | `UNAUTHORIZED` | Pas connecté, session invalide ou expirée, identifiants incorrects, mot de passe actuel incorrect (`details` sur `currentPassword`) |
| 403 | `FORBIDDEN` | Connecté mais action interdite (ex. un MEMBER veut supprimer le projet) |
| 404 | `NOT_FOUND` | Ressource inexistante **ou non visible par l'utilisateur** (on ne révèle pas son existence), route inconnue |
| 409 | `CONFLICT` | E-mail déjà utilisé, membre déjà présent, retrait du dernier admin |
| 413 | `PAYLOAD_TOO_LARGE` | Corps supérieur à 100 ko |
| 429 | `TOO_MANY_REQUESTS` | Plus de 5 échecs de connexion en une minute pour un même couple IP + e-mail |
| 500 | `INTERNAL_ERROR` | Erreur inattendue (aucun détail technique renvoyé) |

**Convention dans les contrôleurs :** `const data = createTaskSchema.parse(req.body)`. En cas d'échec, la `ZodError` est transformée automatiquement en 400 `VALIDATION_ERROR`. Le corps est validé **avant** les droits : un corps invalide donne 400 même sur une ressource interdite. Les erreurs métier passent par `throw AppError.forbidden()`, `AppError.notFound()`, `AppError.conflict('…')`, etc.

---

## Santé

| | Route | Réponse |
|---|---|---|
| ✅ | `GET /health` | `200 { status: "ok", db: "up", timestamp }` ou `503 { status: "degraded", db: "down", … }` |

## Auth (Nicolas) : routes publiques

| | Route | Corps | Réponses |
|---|---|---|---|
| ✅ | `POST /auth/register` | `registerSchema` : `{ name, email, password }` | **201** `AuthResponse` + cookie · 400 · 409 e-mail déjà utilisé. Les champs non prévus sont ignorés |
| ✅ | `POST /auth/login` | `loginSchema` : `{ email, password }` | **200** `AuthResponse` + cookie · 400 · **401 « Email ou mot de passe incorrect »** (message identique que l'e-mail existe ou non) · 429 |
| ✅ | `POST /auth/logout` | — | **204**, cookie supprimé (même sans session) |
| ✅ | `GET /auth/me` | — | **200** `AuthResponse` · 401 |

Règles : e-mail normalisé (minuscules, sans espaces) et unique. Mot de passe de 8 à 72 caractères (et 72 octets au plus : les accents et les emojis comptent double ou plus), avec au moins une lettre et un chiffre. Le mot de passe est stocké hashé avec bcrypt et `passwordHash` n'est **jamais** renvoyé.

**Limite de connexion :** au plus **5 échecs (401) par minute** pour un même couple **IP + e-mail** (e-mail normalisé). La tentative suivante reçoit **429**, même avec le bon mot de passe, avec l'en-tête `Retry-After` (secondes à attendre). Les connexions réussies et les requêtes invalides (400) ne sont pas comptées. Le compteur est en mémoire : il repart de zéro au redémarrage de l'API.

```ts
interface PublicUser { id: string; name: string; email: string; createdAt: string }
interface AuthResponse { user: PublicUser }
```

## Utilisateurs (Nicolas) : routes protégées

| | Route | Corps / query | Réponses |
|---|---|---|---|
| ✅ | `PATCH /users/me` | `updateProfileSchema` : `{ name?, email?, currentPassword?, newPassword? }` | **200** `AuthResponse` · 400 · 401 mot de passe actuel incorrect (avec `details` sur `currentPassword`) · 409 e-mail pris |
| ✅ | `GET /users?search=ali` | `search` : 2 à 100 caractères, sur le nom ou l'e-mail, sans tenir compte de la casse | **200** `UserSummary[]` (10 maximum, triés par nom) · 400 |

`PATCH /users/me` : au moins un champ, champs non prévus refusés (400). `newPassword` exige `currentPassword`. Les `details` du 401 permettent au front de distinguer un mot de passe actuel incorrect d'une session expirée.

## Projets (Nicolas) : routes protégées

| | Route | Corps | Réponses | Droits |
|---|---|---|---|---|
| ✅ | `GET /projects` | — | **200** `ProjectDto[]` (mes projets, du plus récent au plus ancien) | membre |
| ✅ | `POST /projects` | `createProjectSchema` : `{ name, description?, endDate? }` | **201** `ProjectDto` · 400 | connecté (devient ADMIN) |
| ✅ | `GET /projects/:id` | — | **200** `ProjectDetailDto` · 404 | membre |
| ✅ | `PATCH /projects/:id` | `updateProjectSchema` (au moins un champ) | **200** `ProjectDto` · 400 · 403 · 404 | ADMIN |
| ✅ | `DELETE /projects/:id` | — | **204** (supprime aussi ses tâches et ses membres) · 403 · 404 | ADMIN |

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
| ✅ | `GET /projects/:id/members` | — | **200** `MemberDto[]` (dans l'ordre d'arrivée) · 404 | membre |
| ✅ | `POST /projects/:id/members` | `addMemberSchema` : `{ email, role? = MEMBER }` | **201** `MemberDto` · 400 · 403 · 404 projet ou utilisateur inconnu · 409 déjà membre | ADMIN |
| ✅ | `PATCH /projects/:id/members/:userId` | `updateMemberRoleSchema` : `{ role }` | **200** `MemberDto` · 400 · 403 · 404 projet ou membre inconnu · 409 dernier admin | ADMIN |
| ✅ | `DELETE /projects/:id/members/:userId` | — | **204** · 403 · 404 projet ou membre inconnu · 409 dernier admin | ADMIN (ou soi-même pour quitter) |

```ts
interface MemberDto { userId: string; name: string; email: string; role: 'ADMIN' | 'MEMBER'; joinedAt: string }
```

- **Ajout :** « utilisateur inconnu » (404) et « déjà membre » (409) portent des `details` sur `email`, ce qui les distingue d'un projet introuvable (404 sans `details`). Un membre déjà présent garde son rôle.
- **Retrait ou départ :** les tâches **de ce projet** assignées à la personne se retrouvent sans responsable (`assignee: null`), dans la même transaction.
- **Dernier ADMIN :** il ne peut être ni retiré ni rétrogradé (409), même par deux requêtes simultanées.

✅ Fonctions disponibles pour tout le monde : `getProjectRole`, `isProjectMember`, `isProjectAdmin` (`backend/src/modules/projects/project.policy.ts`).

## Tâches (Romain) : routes protégées

| | Route | Corps / query | Réponses |
|---|---|---|---|
| ✅ | `GET /tasks` | `taskQuerySchema` (voir ci-dessous) | **200** `Paginated<TaskDto>` · 400 |
| ✅ | `POST /tasks` | `createTaskSchema` | **201** `TaskDto` · 400 · 403 (projet inexistant ou dont on n'est pas membre) |
| ✅ | `GET /tasks/:id` | — | **200** `TaskDto` · 404 |
| ✅ | `PATCH /tasks/:id` | `updateTaskSchema` (au moins un champ) | **200** `TaskDto` · 400 · 403 (modification interdite, ou projet cible dont on n'est pas membre) · 404 |
| ✅ | `DELETE /tasks/:id` | — | **204** · 403 · 404 |

**Corps de création :** `{ title, description?, priority? = NORMAL, status? = TODO, dueDate?, projectId?, assigneeId? }`. Les champs inconnus (`creatorId`…) sont refusés (400).

**Visibilité :** ✅ `accessibleTasksWhere(userId)` (`backend/src/modules/tasks/task.access.ts`) rend une tâche visible pour son créateur, son responsable et les membres de son projet. Une tâche hors de ce périmètre renvoie **404**.

**Droits :**

| Action | Tâche personnelle (sans projet) | Tâche de projet |
|---|---|---|
| Voir | créateur, responsable | membres du projet, et le créateur même s'il a quitté le projet |
| Modifier | créateur, responsable | créateur, responsable, ADMIN |
| Supprimer | créateur | créateur, ADMIN |
| Assigner à | soi-même uniquement | un **membre** du projet (sinon 400) |

L'appartenance du responsable est vérifiée dans la même transaction que l'écriture, après un verrou partagé sur le projet : retirer ce membre au même moment ne peut pas laisser un non-membre responsable.

**Filtres `GET /tasks`** (tous facultatifs, **combinés en ET**) :

| Paramètre | Valeurs | Effet |
|---|---|---|
| `status` | `TODO` \| `IN_PROGRESS` \| `DONE` | |
| `priority` | `LOW` \| `NORMAL` \| `HIGH` | |
| `projectId` | id | un projet non accessible donne une liste vide |
| `assigneeId` | id \| `me` \| `none` | `none` = tâches sans responsable |
| `dueFrom`, `dueTo` | `AAAA-MM-JJ` | bornes incluses, 400 si `dueFrom > dueTo` |
| `overdue` | `true` \| `false` | en retard = échéance passée et statut ≠ DONE |
| `q` | texte (100 caractères max) | recherche dans le titre, insensible à la casse ; `%` et `_` sont cherchés tels quels |
| `sort` | `dueDate`, `priority`, `createdAt`, `updatedAt`, préfixe `-` pour décroissant | défaut `-updatedAt`. Tâches sans échéance en dernier |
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
  canEdit: boolean; canDelete: boolean;   // droits de l'utilisateur connecté (tableau « Droits » ci-dessus)
  createdAt: string; updatedAt: string;   // updatedAt = date de dernière modification
}
interface Paginated<T> { items: T[]; total: number; page: number; pageSize: number }
interface UserSummary { id: string; name: string; email: string }
```

## Tableau de bord (Nicolas) : route protégée

| | Route | Réponse |
|---|---|---|
| ✅ | `GET /dashboard` | **200** `DashboardDto` · 401 |

Calculé sur le même périmètre que `GET /tasks`, avec `accessibleTasksWhere`.

✅ Briques réutilisables (`backend/src/modules/tasks/`) pour rester cohérent avec `GET /tasks` :

| Fonction | Fichier | Rôle |
|---|---|---|
| `overdueWhere(today)` / `dueSoonWhere(today)` | `task.query.ts` | conditions Prisma « en retard » / « échéance proche » |
| `taskDtoInclude`, `toTaskDtos(tasks, today, userId)` | `task.dto.ts` | `include` Prisma et conversion en `TaskDto` (droits compris, une seule requête pour les rôles) |
| `todayDateOnly()` | `task.rules.ts` | date du jour `AAAA-MM-JJ` (UTC) |

```ts
const today = todayDateOnly();
const where = { AND: [accessibleTasksWhere(userId), overdueWhere(today)] };
const tasks = await prisma.task.findMany({ where, include: taskDtoInclude, orderBy: { dueDate: 'asc' } });
const overdue = await toTaskDtos(tasks, today, userId);
```

```ts
interface DashboardDto {
  counts: { TODO: number; IN_PROGRESS: number; DONE: number };
  overdue: TaskDto[];   // en retard, triées par échéance croissante
  dueSoon: TaskDto[];   // échéance entre aujourd'hui et J+3 inclus, même tri
}
```

---

## Outils de test disponibles (`backend/tests/helpers/`)

| Fichier | Contenu |
|---|---|
| `app.ts` | `makeTestApp()` : l'application configurée pour les tests |
| `auth.ts` | `authCookieFor(user)` : cookie de session sans passer par `/auth/login` |
| `openapi.ts` | `expectDocumented('GET /tasks/{id}', res)` : vérifie qu'une réponse respecte la spécification OpenAPI |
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

## Modifier une route

La spécification est dans `backend/src/modules/docs/openapi.ts`. Les corps de requête et la query string y sont générés depuis les schémas zod de `shared/`, donc rien à recopier. Reste à décrire la route et ses réponses. Les tests échouent en cas d'oubli : `UT-DOC-01` compare la spécification aux routes montées dans Express, `IT-DOC-01` à `03` comparent les réponses réelles aux schémas documentés.
