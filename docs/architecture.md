# Architecture de TaskFlow

Ce document explique comment l'application est construite et pourquoi. Voir aussi :

- [README.md](../README.md) : installation, lancement, données de démonstration ;
- [api.md](api.md) et Swagger UI (http://localhost:4000/api/docs) : routes, formats et codes d'erreur ;
- [rapport-qualite.md](rapport-qualite.md) : résultats des tests, anomalies, risques.

## 1. Vue d'ensemble

```mermaid
flowchart LR
  user["Navigateur"]
  subgraph compose["docker compose"]
    front["frontend : Vite + React<br/>port 5173"]
    api["backend : Express 5<br/>port 4000"]
    db[("PostgreSQL 16<br/>port 5433 sur la machine hôte")]
  end
  shared["shared/ : schémas zod, types, constantes"]

  user -->|"pages"| front
  user -->|"/api + cookie de session"| front
  front -->|"proxy /api"| api
  api -->|"Prisma"| db
  shared -.->|"validation des formulaires"| front
  shared -.->|"validation des requêtes"| api
```

Le navigateur ne parle qu'à une seule origine (`localhost:5173`) : Vite sert les pages et transmet `/api` au backend. Le cookie de session est donc toujours envoyé à la même origine. L'API reste accessible directement sur le port 4000 (Swagger, tests).

Le projet est un monorepo npm (workspaces) :

| Dossier | Contenu |
| --- | --- |
| `shared/` | Schémas zod, types des réponses, constantes métier. Importé tel quel par le front et le back |
| `backend/` | API REST, schéma et migrations Prisma, tests unitaires et d'intégration |
| `frontend/` | Application React, tests unitaires |
| `e2e/` | Tests Playwright |
| `perf/` | Scénarios de performance k6 |

## 2. Backend

### Chemin d'une requête

```mermaid
flowchart LR
  req["Requête"] --> common["helmet, cors,<br/>JSON 100 ko, cookies"]
  common --> public["Routes publiques<br/>/health, /auth, /docs"]
  common --> auth["requireAuth"]
  auth --> routes["*.routes.ts<br/>schéma zod .parse()"]
  routes --> service["*.service.ts<br/>droits et transactions"]
  service --> rules["*.rules.ts<br/>règles pures"]
  service --> prisma[("Prisma / PostgreSQL")]
  service --> dto["*.dto.ts<br/>réponse JSON"]
  auth -. "401" .-> error["errorHandler"]
  routes -. "400" .-> error
  service -. "403, 404, 409" .-> error
```

`createApp()` (`app.ts`) construit l'application à partir de ses dépendances (secret, origine CORS, vérification de la base) sans ouvrir de port : les tests l'utilisent directement avec Supertest. `server.ts` valide la configuration puis écoute.

### Organisation d'un module (`backend/src/modules/<nom>/`)

| Fichier | Rôle | Testé par |
| --- | --- | --- |
| `*.routes.ts` | Lit la requête, la valide avec zod, choisit le statut HTTP | intégration |
| `*.service.ts` | Accès à la base, droits, transactions | intégration |
| `*.rules.ts`, `task.query.ts` | Fonctions pures : droits, retard, filtres, tri | unitaires |
| `*.dto.ts` | Conversion d'une ligne Prisma en réponse JSON, champ par champ | unitaires, intégration |
| `*.access.ts`, `project.policy.ts` | Périmètre de visibilité, rôles, verrou du projet | intégration |

Modules : `health`, `auth`, `users`, `projects` (projets et membres), `tasks`, `dashboard`, `docs` (OpenAPI).

Toutes les erreurs passent par `middlewares/errorHandler.ts`, qui leur donne le même format. Une erreur imprévue est écrite dans les logs du serveur ; le client reçoit un 500 sans détail technique.

## 3. Frontend

| Dossier (`frontend/src/`) | Rôle |
| --- | --- |
| `api/` | Appels HTTP (`apiFetch`, erreurs `ApiError`), clés de cache TanStack Query |
| `components/ui/` | Kit d'interface : boutons, champs, fenêtres, notifications |
| `features/auth`, `dashboard`, `projects`, `tasks` | Pages et logique de chaque fonctionnalité |
| `pages/` | Accueil (tableau de bord) et page 404 |

- **Données du serveur :** TanStack Query garde les réponses en cache. Après chaque écriture sur une tâche, la liste et le tableau de bord sont invalidés : les indicateurs se mettent à jour sans recharger la page.
- **Session :** `AuthProvider` interroge `GET /auth/me` au chargement. `ProtectedRoute` redirige vers `/login` en gardant la page demandée ; `GuestRoute` protège les pages réservées aux visiteurs. Un 401 pendant l'utilisation déclenche une nouvelle vérification de la session.
- **Filtres des tâches :** ils sont dans l'URL, donc conservés au rechargement et partageables.
- **Masquer un bouton n'est pas une sécurité :** l'interface cache les actions interdites, mais seul le backend décide.

## 4. Modèle de données

Source : `backend/prisma/schema.prisma`.

```mermaid
erDiagram
  User ||--o{ ProjectMember : "participe"
  Project ||--o{ ProjectMember : "a pour membres"
  User ||--o{ Project : "crée"
  Project |o--o{ Task : "contient"
  User ||--o{ Task : "crée"
  User |o--o{ Task : "est responsable de"
  Project |o--o{ Label : "définit"
  Task ||--o{ TaskLabel : ""
  Label ||--o{ TaskLabel : ""
  Task ||--o{ Comment : ""
  User ||--o{ Comment : "écrit"

  User {
    string id PK
    string name
    string email UK
    string passwordHash
    datetime createdAt
    datetime updatedAt
  }
  Project {
    string id PK
    string name
    string description "facultatif"
    date endDate "facultatif"
    string createdById FK
    datetime createdAt
    datetime updatedAt
  }
  ProjectMember {
    string id PK
    string projectId FK "unique avec userId"
    string userId FK
    ProjectRole role "ADMIN ou MEMBER"
    datetime joinedAt
  }
  Task {
    string id PK
    string title
    string description "facultatif"
    TaskPriority priority "LOW, NORMAL ou HIGH"
    TaskStatus status "TODO, IN_PROGRESS ou DONE"
    date dueDate "facultatif"
    string projectId FK "vide = tâche personnelle"
    string creatorId FK
    string assigneeId FK "facultatif"
    datetime createdAt
    datetime updatedAt
  }
  Label {
    string id PK
    string name "unique avec projectId"
    string color
    string projectId FK "facultatif"
  }
  TaskLabel {
    string taskId PK, FK
    string labelId PK, FK
  }
  Comment {
    string id PK
    string taskId FK
    string authorId FK
    string content
    datetime createdAt
  }
```

- **Suppression d'un projet :** ses membres, ses tâches et ses étiquettes sont supprimés (cascade).
- **Suppression d'un utilisateur** (aucune route ne le permet aujourd'hui) : refusée par la base s'il a créé un projet ; sinon ses tâches créées sont supprimées et celles dont il est responsable n'ont plus de responsable.
- **Dates sans heure :** `dueDate` et `endDate` sont des colonnes `DATE`, échangées au format `AAAA-MM-JJ`. Il n'y a donc aucun décalage de fuseau horaire.
- **`Label`, `TaskLabel` et `Comment`** existent en base mais n'ont ni route ni écran (bonus non réalisés).

## 5. Authentification

```mermaid
sequenceDiagram
  actor N as Navigateur
  participant A as API
  participant B as PostgreSQL

  N->>A: POST /api/auth/login (e-mail, mot de passe)
  A->>A: limite de tentatives (IP + e-mail)
  alt déjà 5 échecs dans la minute
    A-->>N: 429 + Retry-After
  else
    A->>B: utilisateur avec cet e-mail
    B-->>A: hash bcrypt, ou rien
    A->>A: comparaison bcrypt (hash factice si e-mail inconnu)
    alt identifiants incorrects
      A-->>N: 401, même message dans tous les cas
    else
      A->>A: signe un JWT (HS256, 7 jours)
      A-->>N: 200 + cookie HttpOnly, SameSite=Strict
    end
  end

  N->>A: GET /api/tasks (cookie envoyé par le navigateur)
  A->>A: vérifie la signature et l'expiration du JWT
  A->>B: l'utilisateur existe-t-il toujours ?
  B-->>A: id, nom, e-mail
  A->>B: tâches visibles par cet utilisateur
  A-->>N: 200

  N->>A: POST /api/auth/logout
  A-->>N: 204, cookie supprimé
```

## 6. Règles d'accès

| Ressource | Voir | Modifier | Supprimer |
| --- | --- | --- | --- |
| Tâche personnelle | créateur, responsable | créateur, responsable | créateur |
| Tâche de projet | membres du projet, créateur, responsable | créateur, responsable, ADMIN | créateur, ADMIN |
| Projet | membres | ADMIN | ADMIN |
| Membres d'un projet | membres | ADMIN | ADMIN, ou soi-même pour partir |

- **404 plutôt que 403** quand la ressource n'est pas visible : la réponse est la même que si elle n'existait pas. Le 403 est réservé aux ressources visibles.
- **Un seul périmètre de visibilité :** `accessibleTasksWhere()` est utilisé par la liste des tâches et par le tableau de bord, qui ne peuvent donc pas se contredire.
- **Un responsable est toujours membre du projet :** vérifié à l'assignation, dans la même transaction que l'écriture et après un verrou partagé sur le projet (`task.service.ts`) ; quitter un projet, qui verrouille ce même projet, désassigne ses tâches. Les deux opérations ne peuvent donc pas se croiser.
- **Les droits sont calculés par le serveur et envoyés à l'interface :** chaque tâche renvoyée porte `canEdit` et `canDelete` (règles de `task.rules.ts`). L'interface masque les actions interdites ; le serveur les refuse de toute façon.
- **Un projet garde toujours un ADMIN :** les écritures sur un projet et ses membres verrouillent d'abord la ligne du projet (`project.access.ts`), pour que deux départs simultanés ne le laissent pas sans administrateur.

## 7. Sécurité

| Risque | Protection |
| --- | --- |
| Vol de mots de passe | bcrypt (coût 10) ; `passwordHash` jamais renvoyé |
| Vol de session par XSS | Cookie `HttpOnly` ; React échappe le texte affiché ; CSP de helmet sur les réponses de l'API |
| CSRF | Cookie `SameSite=Strict`, CORS limité à une origine |
| Force brute | 5 échecs par minute pour un même couple IP + e-mail |
| Découverte des comptes à la connexion | Même message et même calcul bcrypt que l'e-mail existe ou non |
| Injection SQL | Requêtes paramétrées par Prisma |
| Champs imposés par le client | Schémas zod stricts, ou champs inconnus ignorés à l'inscription ; données recopiées une par une |
| Accès aux données d'autrui | Droits vérifiés côté serveur sur chaque route |
| Requêtes mal formées | Octet nul ou URL mal encodée refusés (400) avant d'atteindre la base ; corps limité à 100 ko |
| Fuite d'informations techniques | Erreur 500 générique, `X-Powered-By` masqué |
| Secrets dans le dépôt | `.env` ignoré par Git, `.env.example` factice, démarrage refusé si `JWT_SECRET` fait moins de 32 caractères |

**Swagger UI (`/api/docs`)** est public et reste actif en production : la page ne contient ni donnée ni secret, le contrat est déjà public dans le dépôt et chaque route vérifie elle-même la session. Sa CSP est celle de helmet sans `upgrade-insecure-requests`, qui empêcherait certains navigateurs de charger la page en HTTP. Le reste de l'API garde la CSP complète. Pour ne pas l'exposer, retirer la ligne `app.use('/api/docs', …)` de `app.ts`.

## 8. Configuration

Installation et lancement : voir le [README](../README.md). Les variables sont dans `.env` à la racine (modèle : `.env.example`).

| Variable | Utilisée par | Rôle |
| --- | --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | docker compose | Compte et base PostgreSQL |
| `DB_PORT` | docker compose | Port de PostgreSQL sur la machine hôte (5433) |
| `JWT_SECRET` | API | Signature des sessions, 32 caractères minimum. Le changer déconnecte tout le monde |
| `DATABASE_URL` | API et Prisma hors Docker | Base de l'application (docker compose la construit lui-même) |
| `DATABASE_URL_TEST` | tests d'intégration | Base vidée à chaque test : son nom doit contenir `test` |

Fixées par `docker-compose.yml`, à définir soi-même hors Docker si la valeur par défaut ne convient pas :

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` : cookie `Secure` (HTTPS obligatoire), données de démo refusées |
| `PORT` | `4000` | Port de l'API |
| `CORS_ORIGIN` | `http://localhost:5173` | Seule origine autorisée à appeler l'API depuis un autre domaine |
| `API_PROXY_TARGET` | `http://localhost:4000` | Adresse de l'API pour le proxy de Vite |
| `VITE_USE_POLLING` | désactivé | Surveillance des fichiers dans Docker sur macOS et Windows |

L'API valide ses variables au démarrage (`config/env.ts`) et refuse de démarrer si l'une est invalide.

## 9. Choix techniques

| Choix | Raison |
| --- | --- |
| Monorepo avec `shared/` | Une seule définition des règles de validation et des types, utilisée des deux côtés |
| zod | Le même schéma valide le formulaire, la requête, et génère la documentation OpenAPI |
| JWT dans un cookie `HttpOnly` | Pas de table de sessions, et aucun jeton lisible en JavaScript |
| Prisma + PostgreSQL | Migrations versionnées, requêtes paramétrées et typées, contraintes d'unicité garanties par la base |
| TanStack Query | Cache et actualisation des indicateurs après une écriture |
| Contraintes et verrous en base plutôt que vérifications préalables | Deux requêtes simultanées ne contournent pas les règles (e-mail unique, membre unique, dernier ADMIN) |
| Vitest partout, Supertest, Playwright | Un seul outil unitaire pour les trois paquets ; vraie base en intégration ; vrai navigateur en E2E |
| OpenAPI écrite en TypeScript | Corps de requête générés depuis zod, réponses vérifiées par le compilateur et par les tests |

## 10. Tests et intégration continue

| Niveau | Outil | Périmètre |
| --- | --- | --- |
| Unitaires | Vitest, React Testing Library | Règles pures, schémas, middlewares, composants et pages (API simulée) |
| Intégration | Vitest, Supertest | API complète avec une vraie base PostgreSQL dédiée, vidée avant chaque test |
| End-to-end | Playwright | Application complète, sur ordinateur et mobile |
| Sécurité | `npm run test:security` | Scénarios d'attaque contre l'API |
| Performance | `npm run test:perf` (k6) | Temps de réponse sous charge |

Les tests d'intégration refusent de démarrer si le nom de la base ne contient pas `test`. Les résultats sont dans le [rapport qualité](rapport-qualite.md).

La CI GitHub Actions (`.github/workflows/ci.yml`) s'exécute à chaque pull request et à chaque push sur `main` :

```mermaid
flowchart LR
  push["Pull request<br/>ou push sur main"] --> quality["quality<br/>lint, typecheck, tests unitaires, couverture"]
  push --> integration["integration<br/>tests d'intégration et de sécurité avec PostgreSQL"]
  quality --> e2e["e2e<br/>docker compose + Playwright"]
```

## 11. Limites connues

**Sessions et comptes**

- Un JWT ne peut pas être révoqué avant son expiration (7 jours). La déconnexion supprime le cookie du navigateur, mais une copie du jeton resterait valable. Changer son mot de passe ne ferme pas les autres sessions.
- Changer son e-mail ne redemande pas le mot de passe, et aucun e-mail de vérification n'est envoyé.
- Il n'y a ni « mot de passe oublié », ni suppression de compte.
- L'inscription révèle si un e-mail est déjà utilisé (409), et la recherche d'utilisateurs montre les e-mails à toute personne connectée : c'est nécessaire pour inviter un membre.

**Limite de tentatives de connexion**

- Le compteur est en mémoire : il est perdu au redémarrage et n'est pas partagé entre plusieurs instances de l'API.
- Derrière le proxy du front, l'API voit la même IP pour tout le monde. La limite s'applique alors par e-mail : quelqu'un peut bloquer la connexion d'un compte en échouant volontairement.
- Seule la connexion est limitée. Un même mot de passe essayé sur beaucoup de comptes n'est pas freiné.

**Fonctionnement**

- Les images Docker sont des images de développement (rechargement à chaud, serveur Vite). Il n'y a pas de déploiement de production.
- « Aujourd'hui » est la date UTC du serveur : en France, une tâche passe en retard à 1 h ou 2 h du matin.
- Les étiquettes et les commentaires sont prévus en base mais pas dans l'API.
- Une invitation ne fonctionne que pour un utilisateur déjà inscrit.
