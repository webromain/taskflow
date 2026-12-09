# TaskFlow : plan d'implémentation

> Projet M1 DEV1, tests logiciels, binôme.
> Stack : **React + TypeScript** (front) · **Node.js + TypeScript** (back).
> Rappel : l'évaluation porte surtout sur la **stratégie de test**. L'appli doit être propre, mais les tests et la doc rapportent le plus de points.

---

## 0. Choix techniques

| Couche | Choix | Pourquoi |
|---|---|---|
| Monorepo | npm workspaces : `backend/`, `frontend/`, `shared/` | Un seul dépôt Git, schémas de validation partagés |
| Front | Vite + React 18 + TS, React Router, TanStack Query, React Hook Form + Zod, Tailwind CSS | TanStack Query rafraîchit les indicateurs après une mutation (exigence du dashboard) ; Tailwind facilite le responsive |
| Back | Express + TS, Prisma ORM, PostgreSQL (Docker) | Prisma protège des injections SQL et gère les migrations et les seeds |
| Validation | **Zod**, schémas dans `shared/`, utilisés côté client **et** côté serveur | Exigence « validé côté client et côté serveur » |
| Auth | bcrypt (hash) + JWT dans un **cookie httpOnly, SameSite=Strict** | Session maintenue jusqu'à la déconnexion, pas de token lisible en JS |
| Sécurité | helmet, cors (origine stricte), express-rate-limit sur `/auth` | Matière pour les tests de sécurité |
| Doc API | OpenAPI 3 (swagger-ui-express sur `/api/docs`) | Livrable « documentation de l'API » |
| Tests unitaires | **Vitest** (back + front), React Testing Library | Rapide, même outil des deux côtés |
| Tests d'intégration | **Vitest + Supertest** sur une **base de test dédiée** | Données reproductibles, séparées des données réelles |
| Tests E2E | **Playwright** | Captures d'écran et rapport HTML (preuves d'exécution) |
| Tests de performance | **k6** (ou autocannon) | Rapport chiffré (p95, débit, taux d'erreur) |
| Tests de sécurité | Supertest (scénarios d'attaque) + `npm audit` + OWASP ZAP baseline (bonus) | |
| CI | GitHub Actions : lint, typecheck, unit, intégration, E2E à chaque push/PR | Exigence « intégrer l'exécution dans le processus de développement » |
| Secrets | `.env` ignoré par Git, `.env.example` versionné | Aucun secret en clair dans le dépôt |

**Catégories de tests retenues** : unitaires, intégration, E2E, sécurité (les 4 obligatoires) + performance en 5e. Le 5e sert de marge si une catégorie est jugée faible.

---

## 1. Arborescence cible

```
taskflow/
├── .github/workflows/ci.yml
├── docker-compose.yml          # postgres (dev) + postgres-test
├── package.json                # workspaces
├── shared/src/schemas/         # zod : auth, user, task, project
├── backend/
│   ├── prisma/schema.prisma, migrations/, seed.ts, seed.test.ts
│   ├── src/
│   │   ├── app.ts / server.ts
│   │   ├── config/env.ts       # validation des variables d'env avec zod
│   │   ├── middlewares/        # auth, validate, errorHandler, rateLimit
│   │   ├── modules/{auth,users,projects,members,tasks,dashboard}/
│   │   │     ├── *.routes.ts  *.controller.ts  *.service.ts  *.policy.ts
│   │   └── utils/              # isOverdue, isDueSoon, buildTaskFilter…
│   ├── openapi.yaml
│   └── tests/{unit,integration,security}/
├── frontend/
│   ├── src/{api,components,features,pages,hooks,routes}/
│   └── tests/unit/
├── e2e/                        # Playwright
├── perf/                       # scripts k6
└── docs/
    ├── architecture.md, installation.md, api.md
    ├── cahier-de-tests.md (ou .xlsx)
    ├── fiches-de-tests/        # résultats + captures
    └── rapport-qualite.md
```

---

## 2. Modèle de données

```
User        (id, name, email UNIQUE, passwordHash, createdAt, updatedAt)
Project     (id, name, description?, endDate?, createdById, createdAt, updatedAt)
ProjectMember (id, projectId, userId, role: ADMIN | MEMBER, joinedAt)   UNIQUE(projectId, userId)
Task        (id, title, description?, priority: LOW | NORMAL | HIGH,
             status: TODO | IN_PROGRESS | DONE, dueDate?,
             projectId?, creatorId, assigneeId?, createdAt, updatedAt @updatedAt)
Label       (id, name, color, projectId?)          # étiquettes / catégories
TaskLabel   (taskId, labelId)                      # N–N
Comment     (id, taskId, authorId, content, createdAt)   # optionnel, bonus
```

Relations : un User est membre de N Projects via ProjectMember (avec un rôle). Un Project contient N Tasks. Une Task a 1 créateur, 0 ou 1 responsable, et N Labels.

### Règles d'accès (dans les fichiers `*.policy.ts`, à tester unitairement)

| Action | Qui peut |
|---|---|
| Voir une tâche perso (sans projet) | son créateur, son responsable |
| Voir une tâche de projet | tout membre du projet |
| Modifier une tâche | créateur, responsable, ou admin du projet |
| Supprimer une tâche | créateur ou admin du projet |
| Assigner une tâche | uniquement à un **membre du projet** (sinon 400/403) |
| Créer un projet | tout utilisateur connecté, qui en devient ADMIN |
| Modifier/supprimer un projet | ADMIN du projet |
| Ajouter/retirer un membre, changer un rôle | ADMIN du projet |
| Retirer le dernier ADMIN | interdit (409) |
| Accès à une ressource non autorisée | **404** (pour ne pas révéler son existence) ou 403, au choix, mais à documenter |

Règles métier :
- Mot de passe ≥ 8 caractères (+ au moins 1 chiffre et 1 lettre, au choix).
- Email unique, normalisé en minuscules et sans espaces.
- **En retard** = `dueDate < aujourd'hui` ET `status ≠ DONE`.
- **Échéance proche** = `dueDate` dans les 3 prochains jours ET `status ≠ DONE`.
- `updatedAt` est mis à jour automatiquement par Prisma.

---

## 3. API REST (préfixe `/api`)

Format d'erreur unique : `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...] } }`
Codes : 200, 201, 204, 400 (validation), 401 (non connecté), 403 (interdit), 404, 409 (conflit, ex. email déjà pris), 429 (rate limit), 500.

| Méthode | Route | Description |
|---|---|---|
| POST | `/auth/register` | Inscription (name, email, password), renvoie 201 + cookie |
| POST | `/auth/login` | Connexion, renvoie 200 + cookie, ou 401 « Email ou mot de passe incorrect » |
| POST | `/auth/logout` | Supprime le cookie, renvoie 204 |
| GET | `/auth/me` | Utilisateur courant |
| PATCH | `/users/me` | Modifier nom/email (et mot de passe avec l'ancien) |
| GET | `/users?search=` | Chercher un utilisateur (pour inviter) |
| GET/POST | `/projects` | Lister mes projets / créer |
| GET/PATCH/DELETE | `/projects/:id` | Détail (avec les tâches) / modifier / supprimer |
| GET/POST | `/projects/:id/members` | Lister / ajouter un membre (par email) |
| PATCH/DELETE | `/projects/:id/members/:userId` | Changer le rôle / retirer |
| GET | `/tasks?status=&priority=&projectId=&assigneeId=&dueBefore=&dueAfter=&overdue=&q=&sort=&page=` | Liste filtrée, filtres **combinés en AND** |
| POST | `/tasks` | Créer une tâche |
| GET/PATCH/DELETE | `/tasks/:id` | Détail / modifier / supprimer |
| GET | `/dashboard` | `{ counts: {todo, inProgress, done}, overdue: [...], dueSoon: [...] }` |
| GET/POST | `/projects/:id/labels`, `/tasks/:id/comments` | Bonus |

Pour les filtres, une seule fonction pure `buildTaskWhere(filters, userId)` construit le `where` Prisma (avec un AND de toutes les conditions et la restriction aux tâches accessibles). Elle est facile à tester unitairement et c'est elle qui garantit « combiner plusieurs filtres sans résultats incohérents ».

---

## 4. Plan d'implémentation étape par étape

Le travail est découpé en **sprints verticaux** : chaque fonctionnalité est livrée **avec ses tests** (back, front, intégration, E2E) avant de passer à la suivante. Il ne faut surtout pas garder tous les tests pour la fin.

### Étape 0 : Initialisation (½ journée, à faire ensemble)
- [ ] `git init`, dépôt GitHub, `.gitignore`, branche `main` protégée, travail par PR.
- [ ] Monorepo npm workspaces, TypeScript strict, ESLint + Prettier, Husky (pre-commit : lint + typecheck).
- [ ] `docker-compose.yml` avec **2 bases** : `taskflow_dev` et `taskflow_test`.
- [ ] `.env.example` (DATABASE_URL, DATABASE_URL_TEST, JWT_SECRET, CORS_ORIGIN, PORT).
- [ ] Backend : Express + route `/api/health` + Vitest + Supertest, avec un premier test vert.
- [ ] Frontend : Vite React TS + Tailwind + Router + Vitest, avec un premier test vert.
- [ ] Playwright installé, avec un premier test « la page de login s'affiche ».
- [ ] CI GitHub Actions : install, lint, typecheck, test unitaires, puis intégration (service postgres), puis E2E.

### Étape 1 : Authentification et profil
**Back**
- [ ] Schéma Prisma `User`, migration.
- [ ] Schémas Zod `registerSchema`, `loginSchema`, `updateProfileSchema` dans `shared/`.
- [ ] Middleware `validate(schema)`, `errorHandler` global, `requireAuth` (lecture du cookie JWT).
- [ ] Routes `register`, `login`, `logout`, `me`, `PATCH /users/me`.
- [ ] Email dupliqué renvoie 409 ; mauvais identifiants renvoient 401 avec un **message générique** (pas de distinction email/mdp).
- [ ] Rate limiting sur `/auth/login`.

**Front**
- [ ] `AuthContext` (+ `GET /auth/me` au chargement), `ProtectedRoute`, redirection vers `/login`.
- [ ] Pages Inscription, Connexion et Profil, avec erreurs de champ en direct (zod) et erreurs serveur affichées.
- [ ] Layout avec navbar (bouton Déconnexion, menu burger sur mobile), toasts de succès et d'erreur.

**Tests associés** : unitaires (schémas zod, hash/compare, génération/vérification JWT), intégration (register/login/me/logout), sécurité (accès sans cookie, JWT falsifié ou expiré, hash non renvoyé), E2E (inscription, connexion, déconnexion, page privée protégée).

### Étape 2 : Tâches (CRUD perso)
**Back**
- [ ] Modèle `Task` + enums, migration.
- [ ] `taskSchema` (titre obligatoire 1 à 120 caractères, description ≤ 2000, priorité, statut, date ISO).
- [ ] CRUD `/tasks`, `task.policy.ts` (canView / canEdit / canDelete).
- [ ] Utilitaires `isOverdue(task, now)`, `isDueSoon(task, now)`, qui prennent `now` en paramètre pour rester testables.

**Front**
- [ ] Page liste des tâches (cartes ou tableau), badge priorité, badge statut, **badge rouge « En retard »**.
- [ ] Formulaire création/édition (modal ou page), sélecteur de date.
- [ ] Changement rapide de statut, **modal de confirmation** avant suppression.
- [ ] Affichage de « modifié le … ».

**Tests** : unitaires (policies, isOverdue/isDueSoon avec dates limites : aujourd'hui, hier, dans 3 jours, statut DONE), intégration (CRUD complet, 400 sans titre, 404, updatedAt modifié), sécurité (**IDOR** : l'utilisateur B tente un GET, PATCH ou DELETE sur la tâche de A), E2E (créer, modifier, supprimer avec confirmation, voir le badge retard).

### Étape 3 : Projets, membres et rôles
**Back**
- [ ] Modèles `Project`, `ProjectMember`, migration.
- [ ] CRUD projets (le créateur devient ADMIN), gestion des membres par email.
- [ ] `project.policy.ts` : isMember, isAdmin, protection du dernier admin.
- [ ] Assignation : vérifier que `assigneeId` est membre du projet.
- [ ] Mise à jour des policies des tâches pour tenir compte des projets.

**Front**
- [ ] Page liste des projets, page détail d'un projet (infos + tâches + onglet Membres).
- [ ] Formulaire d'ajout de membre (email), sélecteur de rôle (visible seulement pour les admins).
- [ ] Champ « Projet » et « Responsable » dans le formulaire de tâche (responsables limités aux membres).

**Tests** : unitaires (policies de rôles), intégration (ajout de membre, email inconnu 404, doublon 409, assignation à un non-membre 400), sécurité (un MEMBER tente d'ajouter un membre, de supprimer le projet ou de se promouvoir admin), E2E (créer un projet, inviter le 2e utilisateur, lui assigner une tâche, se connecter avec lui et la voir).

### Étape 4 : Recherche et filtres
**Back**
- [ ] `taskQuerySchema` (zod coerce) et `buildTaskWhere()` (AND de tous les filtres + périmètre d'accès).
- [ ] Recherche `q` : `title contains q, mode insensitive`.
- [ ] Tri (échéance, priorité, date de mise à jour) et pagination.

**Front**
- [ ] Barre de filtres (statut, priorité, projet, responsable, plage de dates) + champ recherche avec debounce.
- [ ] Filtres **synchronisés dans l'URL** (`useSearchParams`), bouton « Réinitialiser ».
- [ ] **État vide** : « Aucune tâche ne correspond à vos critères ».

**Tests** : unitaires (buildTaskWhere pour chaque combinaison, paramètres invalides), intégration (jeu de seed connu, combinaisons de filtres avec un nombre de résultats exact), sécurité (injection dans `q`, valeurs d'enum invalides renvoyant 400, filtre `projectId` d'un projet étranger qui renvoie 0 ou 403), E2E (filtrer, chercher, état vide).

### Étape 5 : Tableau de bord
**Back**
- [ ] `GET /dashboard` : comptage par statut (`groupBy`), liste des tâches en retard, liste des échéances proches (périmètre : tâches accessibles ou assignées).

**Front**
- [ ] 3 cartes compteurs (À faire / En cours / Terminées), section « En retard » en rouge, section « Échéances proches ».
- [ ] Invalidation de la requête `dashboard` après chaque mutation de tâche (TanStack Query), pour que les indicateurs se mettent à jour sans recharger la page.
- [ ] Optionnel : vue Kanban 3 colonnes.

**Tests** : intégration (compteurs exacts sur le seed), E2E (créer une tâche, le compteur « À faire » passe de N à N+1 ; passer une tâche à Terminée, les compteurs bougent).

### Étape 6 : Finitions UX et responsive
- [ ] Vérification mobile (375 px) de toutes les pages, navigation claire.
- [ ] Messages uniformes (succès, validation, erreur réseau), états de chargement (skeletons), page 404.
- [ ] Accessibilité de base : labels de formulaire et focus visibles (Playwright + `@axe-core/playwright`, utile en bonus).

### Étape 7 : Campagne de tests complète
Viser **10 cas minimum par catégorie, idéalement 12 à 15** (nominal, limites, erreurs). Exemples :

**Unitaires (Vitest)**
1. registerSchema accepte des données valides
2. registerSchema refuse un email mal formé
3. Mot de passe de 7 caractères refusé, de 8 caractères accepté (limite)
4. taskSchema refuse un titre vide / de 121 caractères
5. isOverdue : échéance hier + TODO, donc vrai
6. isOverdue : échéance hier + DONE, donc faux
7. isOverdue : échéance aujourd'hui, donc faux (limite)
8. isDueSoon : dans 3 jours vrai / dans 4 jours faux
9. canEditTask : créateur / responsable / admin / étranger
10. buildTaskWhere combine statut + priorité + projet en AND
11. Fonctions de hash : compare OK / KO
12. Front : composant `TaskForm` affiche l'erreur « Titre obligatoire »
13. Front : `ProtectedRoute` redirige si non connecté

**Intégration (Supertest + BDD de test, reset + seed avant chaque fichier)**
1. POST /auth/register renvoie 201 et l'utilisateur est créé en base
2. Register avec un email existant renvoie 409
3. Login OK renvoie 200 + cookie Set-Cookie httpOnly
4. Login avec un mauvais mot de passe renvoie 401 + message générique
5. GET /auth/me sans cookie renvoie 401
6. POST /tasks sans titre renvoie 400 + details
7. PATCH /tasks/:id met à jour updatedAt
8. DELETE /tasks/:id renvoie 204 puis GET renvoie 404
9. GET /tasks?status=TODO&priority=HIGH renvoie le nombre exact attendu
10. GET /tasks?q=rapport, recherche insensible à la casse
11. Assignation à un non-membre renvoie 400
12. GET /dashboard, compteurs exacts

**E2E (Playwright, base de test seedée, serveur lancé par `webServer`)**
1. Inscription réussie, redirection vers le dashboard
2. Inscription avec un email déjà pris, message d'erreur
3. Connexion avec de mauvais identifiants, message explicite
4. Accès à /tasks sans être connecté, redirection vers /login
5. Session conservée après rechargement de la page
6. Créer une tâche, elle apparaît dans la liste et le compteur augmente
7. Modifier une tâche (statut En cours)
8. Supprimer : annuler dans la modal (tâche toujours présente), puis confirmer (tâche supprimée)
9. Tâche en retard affichée avec le badge
10. Filtres combinés + état vide
11. Créer un projet, ajouter un membre, assigner une tâche
12. Modifier son profil, puis se déconnecter
13. Parcours sur viewport mobile (menu burger)

**Sécurité**
1. Mot de passe stocké hashé (bcrypt), jamais renvoyé par l'API
2. JWT falsifié (mauvaise signature) renvoie 401
3. JWT expiré renvoie 401
4. Cookie avec attributs httpOnly, SameSite et Secure (en prod)
5. IDOR lecture : B ne peut pas lire la tâche de A
6. IDOR écriture : B ne peut ni modifier ni supprimer la tâche de A
7. Élévation de privilège : un MEMBER ne peut pas changer les rôles
8. Injection SQL dans `q` et dans l'email de login, sans effet (400 ou résultat vide)
9. XSS : titre `<script>alert(1)</script>` stocké, puis affiché échappé dans l'UI (vérification E2E)
10. Brute force : 6e tentative de login en moins d'une minute renvoie 429
11. En-têtes helmet présents (X-Content-Type-Options, CSP…)
12. CORS : une origine non autorisée est refusée
13. Mass assignment : `PATCH /users/me {"id": ..., "passwordHash": ...}` est ignoré
14. `npm audit` sans vulnérabilité high/critical

**Performance (k6)**
1. GET /tasks, 50 utilisateurs virtuels pendant 30 s, p95 < 300 ms
2. GET /tasks avec 3 filtres combinés sur 10 000 tâches seedées, p95 < 500 ms
3. GET /dashboard sous charge, p95 < 300 ms
4. POST /tasks à 20 req/s, 0 % d'erreur
5. POST /auth/login (bcrypt est coûteux), mesure du p95 et du débit max
6. Montée en charge (ramp 0 à 200 VU), détection du point de rupture
7. Test d'endurance de 5 min à 30 VU, pas de dégradation
8. Recherche `q` sur 10 000 tâches
9. Pagination page 1 contre page 100
10. Temps de chargement du front (Lighthouse : performance ≥ 80)

### Étape 8 : Livrables documentaires
- [ ] **Cahier de tests** : tableau avec ID (ex. `UT-01`, `IT-05`, `E2E-08`, `SEC-03`, `PERF-02`), objectif, préconditions, données, étapes, résultat attendu, **résultat obtenu**, **statut**, **preuve** (lien vers capture ou rapport).
- [ ] **Fiches de tests / preuves** : rapport HTML Vitest, rapport de couverture (`vitest --coverage`, objectif ≥ 80 % sur back/services), rapport HTML Playwright + captures et traces, résumé k6 exporté (JSON/HTML), sortie `npm audit`, captures de la CI verte.
- [ ] **Rapport de synthèse qualité** : couverture, liste des anomalies trouvées (avec criticité bloquante, majeure ou mineure, et état), risques résiduels, limites connues.
- [ ] **Doc technique** : `architecture.md` (schéma front/back/BDD, MCD), `installation.md` (prérequis, `docker compose up`, `npm run dev`, `npm test`, `npm run test:e2e`, `k6 run perf/...`), `api.md` + Swagger.
- [ ] **README** : présentation, lien du dépôt, commandes de lancement de l'appli et des tests, comptes de démo du seed.

Astuce : notez **chaque bug trouvé pendant le développement** (issue GitHub avec un label `bug` et une criticité). Cela alimente directement le rapport qualité, et un rapport sans aucune anomalie est peu crédible.

---

## 5. Répartition dans le binôme (proposition)

| | Personne A : « Back & qualité serveur » | Personne B : « Front & qualité UI » |
|---|---|---|
| Dév | API, Prisma, auth, policies, filtres, dashboard | Pages React, formulaires, filtres UI, dashboard, responsive |
| Tests | Unitaires back, intégration, sécurité, performance | Unitaires front, E2E Playwright, accessibilité |
| Doc | OpenAPI, architecture, installation | Cahier de tests (mise en forme), captures, README |
| Ensemble | Étape 0, schémas Zod partagés, revue croisée des PR, rapport qualité final | |

Chacun relit les PR de l'autre, ce qui améliore la qualité du code et donne une bonne vue d'ensemble pour la soutenance.

---

## 6. Ordre de priorité si le temps manque
1. Auth + CRUD tâches + droits d'accès (cœur de l'appli)
2. Les 4 catégories de tests × 10 cas, avec preuves
3. Projets/membres + filtres + dashboard
4. Rapport qualité + doc
5. Bonus : performance, labels, commentaires, Kanban, ZAP, accessibilité
