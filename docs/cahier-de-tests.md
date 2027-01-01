# Cahier de tests

> **Fichier généré** par `npm run docs:tests` (script [docs/outils/cahier-de-tests.ts](outils/cahier-de-tests.ts)) : ne pas le modifier à la main.
> Les cas viennent des fichiers de test, les statuts de la dernière exécution (1 janvier 2027 à 16:50, commit `bd8491f`).
> Preuves d'exécution et captures : [fiches de tests](fiches-de-tests/README.md). Stratégie, anomalies et risques : [rapport qualité](rapport-qualite.md).

## 1. Conventions

**Identifiants.** Chaque test porte un identifiant unique au début de son titre : `UT-…` (unitaire), `IT-…` (intégration), `SEC-…` (sécurité), `E2E-…` (end-to-end), `PERF-…` (performance). Le segment du milieu indique le domaine : `AUTH` comptes, `TASK` tâches, `PROJ` projets, `MEMB` membres, `DASH` tableau de bord, `UI` kit d'interface, `FRONT` écran React, etc. Rechercher l'identifiant dans le dépôt mène au test.

**Colonnes.** _Cas testé et résultat attendu_ reprend le titre du test, qui décrit la situation et le comportement attendu. _Statut_ est le résultat obtenu lors de l'exécution ci-dessus : ✅ conforme à l'attendu, ❌ écart (le message d'erreur est dans les rapports), ⏭ ignoré volontairement, ❔ non exécuté. Un test _paramétré_ est exécuté pour plusieurs jeux de données. Les tests E2E sont exécutés sur ordinateur (`desktop`) et sur mobile (`mobile`, Pixel 7).

**Préconditions et données, par catégorie.**

| Catégorie | Environnement | Données | Outils | Commande |
| --- | --- | --- | --- | --- |
| Unitaires | Node.js (jsdom pour le front), aucun réseau ni base | Valeurs construites dans chaque test, API simulée côté front | Vitest, Testing Library | `npm run test:unit` |
| Intégration | API Express complète, base PostgreSQL `taskflow_test` | Base vidée avant chaque test, données créées par `backend/tests/helpers/factories.ts` | Vitest, Supertest | `npm run test:integration` |
| Sécurité | Comme l'intégration | Scène d'attaque recréée avant chaque fichier | Vitest, Supertest | `npm run test:security` |
| End-to-end | Application lancée par `docker compose up` | Données de démo rechargées avant l'exécution (`backend/prisma/seed.ts`) ; comptes jetables créés par le formulaire d'inscription | Playwright (Chromium) | `npm run test:e2e` |
| Performance | API et base dédiée `taskflow_perf` | 10 500 tâches, 21 projets, 81 utilisateurs (`perf/donnees.ts`) | k6 | `npm run test:perf` |

## 2. Synthèse

| Catégorie | Cas de test | Exécutions | Réussies | Échouées | Ignorées | Non exécutés |
| --- | --- | --- | --- | --- | --- | --- |
| Unitaires | 280 | 364 | 364 | 0 | 0 | 0 |
| Intégration | 137 | 152 | 152 | 0 | 0 | 0 |
| Sécurité | 29 | 29 | 29 | 0 | 0 | 0 |
| End-to-end | 24 | 48 | 46 | 0 | 2 | 0 |
| Performance | 12 | 12 | 12 | 0 | 0 | 0 |

## 3. Tests unitaires

### 3.1. `shared` (37 cas)

#### auth.schema.test.ts : registerSchema · registerFormSchema · loginSchema · updateProfileSchema

Fichier : [shared/tests/auth.schema.test.ts](../shared/tests/auth.schema.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-AUTH-01 | accepte des données valides | [auth.schema.test.ts:10](../shared/tests/auth.schema.test.ts#L10) | ✅ Réussi |
| UT-AUTH-02 | normalise l'e-mail (espaces, majuscules) | [auth.schema.test.ts:14](../shared/tests/auth.schema.test.ts#L14) | ✅ Réussi |
| UT-AUTH-03 | refuse l'e-mail mal formé « … » _(paramétré)_ | [auth.schema.test.ts:19](../shared/tests/auth.schema.test.ts#L19) | ✅ Réussi (5 variantes) |
| UT-AUTH-04 | refuse un mot de passe de 7 caractères et accepte 8 (limite) | [auth.schema.test.ts:28](../shared/tests/auth.schema.test.ts#L28) | ✅ Réussi |
| UT-AUTH-05 | exige au moins une lettre et un chiffre | [auth.schema.test.ts:33](../shared/tests/auth.schema.test.ts#L33) | ✅ Réussi |
| UT-AUTH-06 | refuse un mot de passe de plus de 72 caractères (limite bcrypt) | [auth.schema.test.ts:42](../shared/tests/auth.schema.test.ts#L42) | ✅ Réussi |
| SEC-29 | la limite de 72 porte aussi sur les octets (accents, emojis), que bcrypt tronquerait | [auth.schema.test.ts:47](../shared/tests/auth.schema.test.ts#L47) | ✅ Réussi |
| UT-AUTH-07 | refuse un nom vide ou réduit à des espaces | [auth.schema.test.ts:63](../shared/tests/auth.schema.test.ts#L63) | ✅ Réussi |
| UT-AUTH-08 | signale tous les champs manquants | [auth.schema.test.ts:67](../shared/tests/auth.schema.test.ts#L67) | ✅ Réussi |
| UT-AUTH-09 | refuse une confirmation de mot de passe différente | [auth.schema.test.ts:75](../shared/tests/auth.schema.test.ts#L75) | ✅ Réussi |
| UT-AUTH-10 | n'applique pas les règles de complexité au login | [auth.schema.test.ts:86](../shared/tests/auth.schema.test.ts#L86) | ✅ Réussi |
| UT-AUTH-11 | refuse un mot de passe vide | [auth.schema.test.ts:90](../shared/tests/auth.schema.test.ts#L90) | ✅ Réussi |
| UT-AUTH-12 | accepte la modification du seul nom | [auth.schema.test.ts:98](../shared/tests/auth.schema.test.ts#L98) | ✅ Réussi |
| UT-AUTH-13 | refuse un objet vide | [auth.schema.test.ts:102](../shared/tests/auth.schema.test.ts#L102) | ✅ Réussi |
| UT-AUTH-14 | exige le mot de passe actuel pour en définir un nouveau | [auth.schema.test.ts:106](../shared/tests/auth.schema.test.ts#L106) | ✅ Réussi |
| UT-AUTH-15 | refuse les champs non prévus (mass assignment) | [auth.schema.test.ts:112](../shared/tests/auth.schema.test.ts#L112) | ✅ Réussi |

#### project.schema.test.ts : Schémas projets

Fichier : [shared/tests/project.schema.test.ts](../shared/tests/project.schema.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-PROJ-01 | accepte un projet avec seulement un nom | [project.schema.test.ts:5](../shared/tests/project.schema.test.ts#L5) | ✅ Réussi |
| UT-PROJ-02 | refuse un nom vide et un nom de 101 caractères | [project.schema.test.ts:9](../shared/tests/project.schema.test.ts#L9) | ✅ Réussi |
| UT-PROJ-03 | accepte une date de fin facultative au format AAAA-MM-JJ | [project.schema.test.ts:14](../shared/tests/project.schema.test.ts#L14) | ✅ Réussi |
| UT-PROJ-04 | refuse une mise à jour vide | [project.schema.test.ts:19](../shared/tests/project.schema.test.ts#L19) | ✅ Réussi |
| UT-PROJ-05 | ajoute un membre avec le rôle MEMBER par défaut et un e-mail normalisé | [project.schema.test.ts:23](../shared/tests/project.schema.test.ts#L23) | ✅ Réussi |
| UT-PROJ-06 | refuse un rôle inconnu | [project.schema.test.ts:27](../shared/tests/project.schema.test.ts#L27) | ✅ Réussi |

#### task.schema.test.ts : createTaskSchema · updateTaskSchema · taskQuerySchema

Fichier : [shared/tests/task.schema.test.ts](../shared/tests/task.schema.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-TASK-01 | applique les valeurs par défaut (priorité NORMAL, statut TODO) | [task.schema.test.ts:5](../shared/tests/task.schema.test.ts#L5) | ✅ Réussi |
| UT-TASK-02 | refuse un titre vide ou composé uniquement d’espaces | [task.schema.test.ts:13](../shared/tests/task.schema.test.ts#L13) | ✅ Réussi |
| UT-TASK-03 | accepte 120 caractères et refuse 121 (limite) | [task.schema.test.ts:19](../shared/tests/task.schema.test.ts#L19) | ✅ Réussi |
| UT-TASK-04 | refuse une priorité ou un statut inconnu | [task.schema.test.ts:24](../shared/tests/task.schema.test.ts#L24) | ✅ Réussi |
| UT-TASK-05 | accepte une échéance AAAA-MM-JJ et refuse une date invalide | [task.schema.test.ts:29](../shared/tests/task.schema.test.ts#L29) | ✅ Réussi |
| UT-TASK-06 | convertit une description vide en null | [task.schema.test.ts:35](../shared/tests/task.schema.test.ts#L35) | ✅ Réussi |
| UT-TASK-07 | refuse les champs non prévus (creatorId imposé par le client) | [task.schema.test.ts:39](../shared/tests/task.schema.test.ts#L39) | ✅ Réussi |
| UT-TASK-08 | accepte une mise à jour partielle sans réappliquer les valeurs par défaut | [task.schema.test.ts:45](../shared/tests/task.schema.test.ts#L45) | ✅ Réussi |
| UT-TASK-09 | refuse une mise à jour vide | [task.schema.test.ts:49](../shared/tests/task.schema.test.ts#L49) | ✅ Réussi |
| UT-TASK-10 | permet d'effacer l'échéance et le responsable avec null | [task.schema.test.ts:53](../shared/tests/task.schema.test.ts#L53) | ✅ Réussi |
| UT-FILT-01 | applique la pagination et le tri par défaut | [task.schema.test.ts:62](../shared/tests/task.schema.test.ts#L62) | ✅ Réussi |
| UT-FILT-02 | convertit les paramètres de query string | [task.schema.test.ts:66](../shared/tests/task.schema.test.ts#L66) | ✅ Réussi |
| UT-FILT-03 | refuse une plage de dates incohérente (début &gt; fin) | [task.schema.test.ts:72](../shared/tests/task.schema.test.ts#L72) | ✅ Réussi |
| UT-FILT-04 | refuse pageSize &gt; 100 et page 0 (limites) | [task.schema.test.ts:78](../shared/tests/task.schema.test.ts#L78) | ✅ Réussi |
| UT-FILT-05 | refuse un tri ou un booléen invalide | [task.schema.test.ts:83](../shared/tests/task.schema.test.ts#L83) | ✅ Réussi |

### 3.2. `backend` (88 cas)

#### app.test.ts : GET /api/health (base simulée) · Configuration HTTP de base

Fichier : [backend/tests/unit/app.test.ts](../backend/tests/unit/app.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-APP-01 | renvoie 200 et status "ok" quand la base répond | [app.test.ts:8](../backend/tests/unit/app.test.ts#L8) | ✅ Réussi |
| UT-APP-02 | renvoie 503 et status "degraded" quand la base renvoie false | [app.test.ts:16](../backend/tests/unit/app.test.ts#L16) | ✅ Réussi |
| UT-APP-03 | renvoie 503 quand la vérification de la base lève une exception | [app.test.ts:23](../backend/tests/unit/app.test.ts#L23) | ✅ Réussi |
| UT-APP-04 | renvoie une erreur 404 JSON au format standard pour une route inconnue | [app.test.ts:38](../backend/tests/unit/app.test.ts#L38) | ✅ Réussi |
| UT-APP-05 | ajoute les en-têtes de sécurité (helmet) et masque X-Powered-By | [app.test.ts:47](../backend/tests/unit/app.test.ts#L47) | ✅ Réussi |
| UT-APP-06 | autorise l'origine du front avec les cookies (CORS) | [app.test.ts:55](../backend/tests/unit/app.test.ts#L55) | ✅ Réussi |
| UT-APP-07 | n'autorise pas une origine étrangère (CORS) | [app.test.ts:62](../backend/tests/unit/app.test.ts#L62) | ✅ Réussi |

#### authLib.test.ts : JWT de session · Mots de passe · Cookie de session · Dates sans heure

Fichier : [backend/tests/unit/authLib.test.ts](../backend/tests/unit/authLib.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-AUTHLIB-01 | renvoie l'id utilisateur pour un jeton valide | [authLib.test.ts:10](../backend/tests/unit/authLib.test.ts#L10) | ✅ Réussi |
| UT-AUTHLIB-02 | refuse un jeton signé avec un autre secret | [authLib.test.ts:15](../backend/tests/unit/authLib.test.ts#L15) | ✅ Réussi |
| UT-AUTHLIB-03 | refuse un jeton expiré | [authLib.test.ts:20](../backend/tests/unit/authLib.test.ts#L20) | ✅ Réussi |
| UT-AUTHLIB-04 | refuse un jeton dont le contenu a été modifié | [authLib.test.ts:25](../backend/tests/unit/authLib.test.ts#L25) | ✅ Réussi |
| UT-AUTHLIB-05 | refuse une chaîne qui n’est pas un JWT | [authLib.test.ts:33](../backend/tests/unit/authLib.test.ts#L33) | ✅ Réussi |
| UT-AUTHLIB-06 | ne stocke jamais le mot de passe en clair et vérifie correctement | [authLib.test.ts:39](../backend/tests/unit/authLib.test.ts#L39) | ✅ Réussi |
| UT-AUTHLIB-07 | est httpOnly et sameSite strict, secure seulement si demandé | [authLib.test.ts:49](../backend/tests/unit/authLib.test.ts#L49) | ✅ Réussi |
| UT-AUTHLIB-08 | convertit AAAA-MM-JJ ↔ Date sans décalage de fuseau | [authLib.test.ts:60](../backend/tests/unit/authLib.test.ts#L60) | ✅ Réussi |
| UT-AUTHLIB-09 | conserve null et undefined | [authLib.test.ts:66](../backend/tests/unit/authLib.test.ts#L66) | ✅ Réussi |

#### env.test.ts : parseEnv

Fichier : [backend/tests/unit/env.test.ts](../backend/tests/unit/env.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-ENV-01 | accepte une configuration valide et applique les valeurs par défaut | [env.test.ts:10](../backend/tests/unit/env.test.ts#L10) | ✅ Réussi |
| UT-ENV-02 | convertit PORT en nombre | [env.test.ts:17](../backend/tests/unit/env.test.ts#L17) | ✅ Réussi |
| UT-ENV-03 | refuse un JWT_SECRET absent | [env.test.ts:21](../backend/tests/unit/env.test.ts#L21) | ✅ Réussi |
| UT-ENV-04 | refuse un JWT_SECRET de 31 caractères (limite) | [env.test.ts:25](../backend/tests/unit/env.test.ts#L25) | ✅ Réussi |
| UT-ENV-05 | refuse un PORT hors limites | [env.test.ts:29](../backend/tests/unit/env.test.ts#L29) | ✅ Réussi |
| UT-ENV-06 | refuse un NODE_ENV inconnu | [env.test.ts:33](../backend/tests/unit/env.test.ts#L33) | ✅ Réussi |

#### errorHandler.test.ts : errorHandler · AppError

Fichier : [backend/tests/unit/errorHandler.test.ts](../backend/tests/unit/errorHandler.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-ERR-01 | convertit une AppError en réponse JSON avec son statut | [errorHandler.test.ts:24](../backend/tests/unit/errorHandler.test.ts#L24) | ✅ Réussi |
| UT-ERR-02 | inclut les détails de validation fournis par une AppError | [errorHandler.test.ts:31](../backend/tests/unit/errorHandler.test.ts#L31) | ✅ Réussi |
| UT-ERR-03 | convertit une ZodError en 400 VALIDATION_ERROR avec le champ concerné | [errorHandler.test.ts:39](../backend/tests/unit/errorHandler.test.ts#L39) | ✅ Réussi |
| UT-ERR-04 | renvoie 500 sans divulguer le message technique pour une erreur inattendue | [errorHandler.test.ts:50](../backend/tests/unit/errorHandler.test.ts#L50) | ✅ Réussi |
| UT-ERR-05 | renvoie 400 INVALID_JSON pour un corps JSON mal formé | [errorHandler.test.ts:61](../backend/tests/unit/errorHandler.test.ts#L61) | ✅ Réussi |
| UT-ERR-06 | renvoie 413 pour un corps trop volumineux | [errorHandler.test.ts:71](../backend/tests/unit/errorHandler.test.ts#L71) | ✅ Réussi |
| UT-ERR-07 | la fabrique produit le bon statut et code (…) _(paramétré)_ | [errorHandler.test.ts:82](../backend/tests/unit/errorHandler.test.ts#L82) | ✅ Réussi (3 variantes) |

#### loginRateLimit.test.ts : UT-AUTH : limite de tentatives de connexion

Fichier : [backend/tests/unit/loginRateLimit.test.ts](../backend/tests/unit/loginRateLimit.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-AUTH-23 | laisse passer 5 échecs puis répond 429 au format standard | [loginRateLimit.test.ts:41](../backend/tests/unit/loginRateLimit.test.ts#L41) | ✅ Réussi |
| UT-AUTH-24 | ne compte ni les connexions réussies ni les requêtes invalides | [loginRateLimit.test.ts:57](../backend/tests/unit/loginRateLimit.test.ts#L57) | ✅ Réussi |
| UT-AUTH-25 | une fois bloqué, même un mot de passe correct est refusé | [loginRateLimit.test.ts:66](../backend/tests/unit/loginRateLimit.test.ts#L66) | ✅ Réussi |
| UT-AUTH-26 | la casse et les espaces de l’e-mail ne contournent pas la limite | [loginRateLimit.test.ts:72](../backend/tests/unit/loginRateLimit.test.ts#L72) | ✅ Réussi |
| UT-AUTH-27 | un autre e-mail ou une autre IP a son propre compteur | [loginRateLimit.test.ts:78](../backend/tests/unit/loginRateLimit.test.ts#L78) | ✅ Réussi |
| UT-AUTH-28 | les adresses IPv6 d’un même réseau /56 partagent le compteur | [loginRateLimit.test.ts:85](../backend/tests/unit/loginRateLimit.test.ts#L85) | ✅ Réussi |
| UT-AUTH-29 | des tentatives simultanées ne contournent pas la limite | [loginRateLimit.test.ts:92](../backend/tests/unit/loginRateLimit.test.ts#L92) | ✅ Réussi |
| UT-AUTH-30 | le compteur repart de zéro après une minute | [loginRateLimit.test.ts:100](../backend/tests/unit/loginRateLimit.test.ts#L100) | ✅ Réussi |
| UT-AUTH-31 | un e-mail absent ou mal formé n’est pas compté | [loginRateLimit.test.ts:111](../backend/tests/unit/loginRateLimit.test.ts#L111) | ✅ Réussi |
| UT-AUTH-32 | chaque instance a son propre compteur | [loginRateLimit.test.ts:120](../backend/tests/unit/loginRateLimit.test.ts#L120) | ✅ Réussi |

#### openapi.test.ts : UT-DOC : la spécification OpenAPI suit le code · UT-DOC : pages servies sur /api/docs

Fichier : [backend/tests/unit/openapi.test.ts](../backend/tests/unit/openapi.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-DOC-01 | documente exactement les routes montées dans Express | [openapi.test.ts:60](../backend/tests/unit/openapi.test.ts#L60) | ✅ Réussi |
| UT-DOC-02 | $name : session exigée si et seulement si elle est documentée _(paramétré)_ | [openapi.test.ts:67](../backend/tests/unit/openapi.test.ts#L67) | ✅ Réussi (22 variantes) |
| UT-DOC-03 | les paramètres de chemin déclarés correspondent à l’URL | [openapi.test.ts:79](../backend/tests/unit/openapi.test.ts#L79) | ✅ Réussi |
| UT-DOC-04 | les exemples de corps sont acceptés par les schémas de validation | [openapi.test.ts:90](../backend/tests/unit/openapi.test.ts#L90) | ✅ Réussi |
| UT-DOC-05 | les exemples de réponses respectent leur schéma | [openapi.test.ts:100](../backend/tests/unit/openapi.test.ts#L100) | ✅ Réussi |
| UT-DOC-06 | toutes les références existent et les operationId sont uniques | [openapi.test.ts:113](../backend/tests/unit/openapi.test.ts#L113) | ✅ Réussi |
| UT-DOC-07 | /openapi.json renvoie la spécification sans session | [openapi.test.ts:126](../backend/tests/unit/openapi.test.ts#L126) | ✅ Réussi |
| UT-DOC-08 | Swagger UI s’affiche, avec ou sans « / » final, et pointe vers la spécification | [openapi.test.ts:133](../backend/tests/unit/openapi.test.ts#L133) | ✅ Réussi |
| UT-DOC-09 | la CSP n’est assouplie que sur /api/docs, et seulement pour le HTTP | [openapi.test.ts:147](../backend/tests/unit/openapi.test.ts#L147) | ✅ Réussi |

#### projectRules.test.ts : Règles des projets · Conversion des projets en JSON

Fichier : [backend/tests/unit/projectRules.test.ts](../backend/tests/unit/projectRules.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-PROJ-07 | seul un ADMIN gère le projet | [projectRules.test.ts:11](../backend/tests/unit/projectRules.test.ts#L11) | ✅ Réussi |
| UT-PROJ-08 | … _(paramétré)_ | [projectRules.test.ts:16](../backend/tests/unit/projectRules.test.ts#L16) | ✅ Réussi (4 variantes) |
| UT-PROJ-09 | dernier administrateur, … _(paramétré)_ | [projectRules.test.ts:25](../backend/tests/unit/projectRules.test.ts#L25) | ✅ Réussi (7 variantes) |
| UT-PROJ-10 | groupTaskCounts regroupe par projet et met 0 aux statuts absents | [projectRules.test.ts:54](../backend/tests/unit/projectRules.test.ts#L54) | ✅ Réussi |
| UT-PROJ-11 | toProjectDto renvoie endDate en AAAA-MM-JJ et n’expose pas createdById | [projectRules.test.ts:67](../backend/tests/unit/projectRules.test.ts#L67) | ✅ Réussi |
| UT-PROJ-12 | toMemberDto n’expose que les champs du contrat | [projectRules.test.ts:82](../backend/tests/unit/projectRules.test.ts#L82) | ✅ Réussi |

#### taskQuery.test.ts : UT-TASK-FILTER : buildTaskWhere · UT-TASK-SORT : buildTaskOrderBy · UT-TASK-PAGE : paginate

Fichier : [backend/tests/unit/taskQuery.test.ts](../backend/tests/unit/taskQuery.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-TASK-FILTER-01 | sans filtre, se limite au périmètre de visibilité | [taskQuery.test.ts:25](../backend/tests/unit/taskQuery.test.ts#L25) | ✅ Réussi |
| UT-TASK-FILTER-02 | statut, priorité et projet sont combinés en ET avec la visibilité | [taskQuery.test.ts:29](../backend/tests/unit/taskQuery.test.ts#L29) | ✅ Réussi |
| UT-TASK-FILTER-03 | assigneeId=… _(paramétré)_ | [taskQuery.test.ts:42](../backend/tests/unit/taskQuery.test.ts#L42) | ✅ Réussi (3 variantes) |
| UT-TASK-FILTER-04 | bornes d’échéance incluses, seules ou ensemble | [taskQuery.test.ts:50](../backend/tests/unit/taskQuery.test.ts#L50) | ✅ Réussi |
| UT-TASK-FILTER-05 | overdue=true / false sont exactement complémentaires | [taskQuery.test.ts:62](../backend/tests/unit/taskQuery.test.ts#L62) | ✅ Réussi |
| UT-TASK-FILTER-09 | overdue=false garde explicitement les tâches sans échéance (pas de NOT sur NULL) | [taskQuery.test.ts:71](../backend/tests/unit/taskQuery.test.ts#L71) | ✅ Réussi |
| UT-TASK-FILTER-06 | q cherche dans le titre sans tenir compte de la casse | [taskQuery.test.ts:77](../backend/tests/unit/taskQuery.test.ts#L77) | ✅ Réussi |
| UT-TASK-FILTER-10 | les jokers % et _ de q sont cherchés littéralement (AN-06) | [taskQuery.test.ts:83](../backend/tests/unit/taskQuery.test.ts#L83) | ✅ Réussi |
| UT-TASK-FILTER-07 | une chaîne vide n’ajoute pas de filtre | [taskQuery.test.ts:89](../backend/tests/unit/taskQuery.test.ts#L89) | ✅ Réussi |
| UT-TASK-FILTER-08 | overdueWhere et dueSoonWhere excluent les tâches terminées | [taskQuery.test.ts:93](../backend/tests/unit/taskQuery.test.ts#L93) | ✅ Réussi |
| UT-TASK-SORT-01 | … _(paramétré)_ | [taskQuery.test.ts:103](../backend/tests/unit/taskQuery.test.ts#L103) | ✅ Réussi (6 variantes) |
| UT-TASK-PAGE-01 | calcule skip / take | [taskQuery.test.ts:116](../backend/tests/unit/taskQuery.test.ts#L116) | ✅ Réussi |

#### taskRules.test.ts : UT-TASK-DATE : calcul des dates · UT-TASK-OVERDUE : isOverdue · UT-TASK-DUESOON : isDueSoon (fenêtre de 3 jours) · UT-TASK-RIGHTS : droits sur les tâches · UT-TASK-ASSIGN : règles d’assignation

Fichier : [backend/tests/unit/taskRules.test.ts](../backend/tests/unit/taskRules.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-TASK-DATE-01 | todayDateOnly renvoie la date UTC au format AAAA-MM-JJ | [taskRules.test.ts:17](../backend/tests/unit/taskRules.test.ts#L17) | ✅ Réussi |
| UT-TASK-DATE-02 | addDays gère les changements de mois et d’année | [taskRules.test.ts:22](../backend/tests/unit/taskRules.test.ts#L22) | ✅ Réussi |
| UT-TASK-OVERDUE-01 | … → … _(paramétré)_ | [taskRules.test.ts:30](../backend/tests/unit/taskRules.test.ts#L30) | ✅ Réussi (6 variantes) |
| UT-TASK-DUESOON-01 | … → … _(paramétré)_ | [taskRules.test.ts:43](../backend/tests/unit/taskRules.test.ts#L43) | ✅ Réussi (7 variantes) |
| UT-TASK-DUESOON-02 | une tâche n’est jamais à la fois en retard et proche de l’échéance | [taskRules.test.ts:55](../backend/tests/unit/taskRules.test.ts#L55) | ✅ Réussi |
| UT-TASK-RIGHTS-01 | tâche personnelle : seul le créateur la voit, la modifie et la supprime | [taskRules.test.ts:75](../backend/tests/unit/taskRules.test.ts#L75) | ✅ Réussi |
| UT-TASK-RIGHTS-02 | projet : un simple membre voit la tâche mais ne peut ni la modifier ni la supprimer | [taskRules.test.ts:85](../backend/tests/unit/taskRules.test.ts#L85) | ✅ Réussi |
| UT-TASK-RIGHTS-03 | projet : le responsable modifie mais ne supprime pas | [taskRules.test.ts:91](../backend/tests/unit/taskRules.test.ts#L91) | ✅ Réussi |
| UT-TASK-RIGHTS-04 | projet : le créateur modifie et supprime | [taskRules.test.ts:97](../backend/tests/unit/taskRules.test.ts#L97) | ✅ Réussi |
| UT-TASK-RIGHTS-05 | projet : un ADMIN modifie et supprime toutes les tâches | [taskRules.test.ts:102](../backend/tests/unit/taskRules.test.ts#L102) | ✅ Réussi |
| UT-TASK-RIGHTS-06 | un non-membre ne voit pas une tâche de projet qui ne le concerne pas | [taskRules.test.ts:108](../backend/tests/unit/taskRules.test.ts#L108) | ✅ Réussi |
| UT-TASK-RIGHTS-07 | un rôle ADMIN n’a aucun effet sur une tâche personnelle | [taskRules.test.ts:114](../backend/tests/unit/taskRules.test.ts#L114) | ✅ Réussi |
| UT-TASK-ASSIGN-01 | sans responsable, toujours valide | [taskRules.test.ts:121](../backend/tests/unit/taskRules.test.ts#L121) | ✅ Réussi |
| UT-TASK-ASSIGN-02 | tâche personnelle : assignable uniquement à son créateur | [taskRules.test.ts:130](../backend/tests/unit/taskRules.test.ts#L130) | ✅ Réussi |
| UT-TASK-ASSIGN-03 | tâche de projet : assignable uniquement à un membre | [taskRules.test.ts:138](../backend/tests/unit/taskRules.test.ts#L138) | ✅ Réussi |

#### userRules.test.ts : UT-AUTH : règles des comptes

Fichier : [backend/tests/unit/userRules.test.ts](../backend/tests/unit/userRules.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-AUTH-16 | toPublicUser ne recopie que les champs publics | [userRules.test.ts:19](../backend/tests/unit/userRules.test.ts#L19) | ✅ Réussi |
| UT-AUTH-17 | escapeLike(« … ») = « … » _(paramétré)_ | [userRules.test.ts:35](../backend/tests/unit/userRules.test.ts#L35) | ✅ Réussi (4 variantes) |
| UT-AUTH-18 | la recherche exige 2 caractères après suppression des espaces (limite) | [userRules.test.ts:44](../backend/tests/unit/userRules.test.ts#L44) | ✅ Réussi |
| UT-AUTH-19 | la recherche accepte 100 caractères et refuse 101 (limite) | [userRules.test.ts:51](../backend/tests/unit/userRules.test.ts#L51) | ✅ Réussi |
| UT-AUTH-20 | la recherche est obligatoire et unique | [userRules.test.ts:56](../backend/tests/unit/userRules.test.ts#L56) | ✅ Réussi |
| UT-AUTH-21 | un octet nul est refusé (400) avant d’atteindre PostgreSQL | [userRules.test.ts:61](../backend/tests/unit/userRules.test.ts#L61) | ✅ Réussi |
| UT-AUTH-22 | toEmailConflict ne traduit que la violation d’unicité (P2002) | [userRules.test.ts:72](../backend/tests/unit/userRules.test.ts#L72) | ✅ Réussi |

### 3.3. `frontend` (155 cas)

#### App.test.tsx : App - routage et navigation

Fichier : [frontend/tests/unit/App.test.tsx](../frontend/tests/unit/App.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-FRONT-APP-01 | connecté, la route … est affichée et signalée dans la navigation _(paramétré)_ | [App.test.tsx:10](../frontend/tests/unit/App.test.tsx#L10) | ✅ Réussi (4 variantes) |
| UT-FRONT-APP-02 | sur /projects/:id, « Projets » est le seul lien surligné (barre et menu mobile) | [App.test.tsx:29](../frontend/tests/unit/App.test.tsx#L29) | ✅ Réussi |
| UT-FRONT-APP-03 | non connecté, la route privée … mène à la connexion _(paramétré)_ | [App.test.tsx:41](../frontend/tests/unit/App.test.tsx#L41) | ✅ Réussi (5 variantes) |
| UT-FRONT-APP-04 | non connecté, la route … affiche la page « … » _(paramétré)_ | [App.test.tsx:53](../frontend/tests/unit/App.test.tsx#L53) | ✅ Réussi (2 variantes) |
| UT-FRONT-APP-05 | affiche une page 404 pour une route inconnue, même sans session | [App.test.tsx:63](../frontend/tests/unit/App.test.tsx#L63) | ✅ Réussi |
| UT-FRONT-APP-06 | ouvre et ferme le menu mobile | [App.test.tsx:74](../frontend/tests/unit/App.test.tsx#L74) | ✅ Réussi |

#### HomePage.test.tsx : UT-DASH : tableau de bord

Fichier : [frontend/tests/unit/HomePage.test.tsx](../frontend/tests/unit/HomePage.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-DASH-01 | affiche un indicateur de chargement | [HomePage.test.tsx:73](../frontend/tests/unit/HomePage.test.tsx#L73) | ✅ Réussi |
| UT-DASH-02 | les trois compteurs mènent à la liste filtrée par statut | [HomePage.test.tsx:81](../frontend/tests/unit/HomePage.test.tsx#L81) | ✅ Réussi |
| UT-DASH-03 | chaque tâche apparaît dans sa section avec projet, échéance, priorité et statut | [HomePage.test.tsx:103](../frontend/tests/unit/HomePage.test.tsx#L103) | ✅ Réussi |
| UT-DASH-04 | rien en retard ni à venir → messages positifs, sans lien « Tout voir » | [HomePage.test.tsx:141](../frontend/tests/unit/HomePage.test.tsx#L141) | ✅ Réussi |
| UT-DASH-05 | au plus 5 tâches par section, avec le total et le lien « Tout voir » | [HomePage.test.tsx:150](../frontend/tests/unit/HomePage.test.tsx#L150) | ✅ Réussi |
| UT-DASH-06 | exactement 5 tâches → toutes affichées, sans mention du total | [HomePage.test.tsx:163](../frontend/tests/unit/HomePage.test.tsx#L163) | ✅ Réussi |
| UT-DASH-07 | le lien des échéances proches couvre aujourd’hui à J+3 (date UTC) | [HomePage.test.tsx:172](../frontend/tests/unit/HomePage.test.tsx#L172) | ✅ Réussi |
| UT-DASH-08 | erreur de chargement → message lisible, puis « Réessayer » affiche les données | [HomePage.test.tsx:178](../frontend/tests/unit/HomePage.test.tsx#L178) | ✅ Réussi |
| UT-DASH-09 | session absente (401) → le message invite à se connecter | [HomePage.test.tsx:194](../frontend/tests/unit/HomePage.test.tsx#L194) | ✅ Réussi |
| UT-DASH-10 | une tâche modifiée actualise aussitôt les compteurs affichés | [HomePage.test.tsx:201](../frontend/tests/unit/HomePage.test.tsx#L201) | ✅ Réussi |
| UT-DASH-11 | les compteurs sont à jour au retour sur la page, sans rechargement | [HomePage.test.tsx:221](../frontend/tests/unit/HomePage.test.tsx#L221) | ✅ Réussi |
| UT-DASH-12 | une actualisation qui échoue garde les derniers indicateurs et le signale | [HomePage.test.tsx:247](../frontend/tests/unit/HomePage.test.tsx#L247) | ✅ Réussi |

#### apiClient.test.ts : apiFetch

Fichier : [frontend/tests/unit/apiClient.test.ts](../frontend/tests/unit/apiClient.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-FRONT-CLIENT-01 | renvoie le corps JSON et envoie les cookies | [apiClient.test.ts:6](../frontend/tests/unit/apiClient.test.ts#L6) | ✅ Réussi |
| UT-FRONT-CLIENT-02 | renvoie undefined pour une réponse 204 | [apiClient.test.ts:17](../frontend/tests/unit/apiClient.test.ts#L17) | ✅ Réussi |
| UT-FRONT-CLIENT-03 | transforme une erreur API standard en ApiError avec code, message et détails | [apiClient.test.ts:23](../frontend/tests/unit/apiClient.test.ts#L23) | ✅ Réussi |
| UT-FRONT-CLIENT-04 | produit une erreur générique si le corps d'erreur n'est pas au format attendu | [apiClient.test.ts:44](../frontend/tests/unit/apiClient.test.ts#L44) | ✅ Réussi |
| UT-FRONT-CLIENT-05 | produit une erreur réseau explicite si le serveur est injoignable | [apiClient.test.ts:53](../frontend/tests/unit/apiClient.test.ts#L53) | ✅ Réussi |

#### apiHealth.test.ts : getHealth

Fichier : [frontend/tests/unit/apiHealth.test.ts](../frontend/tests/unit/apiHealth.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-FRONT-HEALTH-01 | renvoie l’état de l’API quand /api/health répond 200 | [apiHealth.test.ts:8](../frontend/tests/unit/apiHealth.test.ts#L8) | ✅ Réussi |
| UT-FRONT-HEALTH-02 | ne lève pas d’erreur quand la base est indisponible (503) | [apiHealth.test.ts:18](../frontend/tests/unit/apiHealth.test.ts#L18) | ✅ Réussi |
| UT-FRONT-HEALTH-03 | lève une erreur si le réseau échoue ou si la réponse ne respecte pas le contrat | [apiHealth.test.ts:27](../frontend/tests/unit/apiHealth.test.ts#L27) | ✅ Réussi |

#### authApi.test.ts : UT-FRONT-AUTH : appels de session

Fichier : [frontend/tests/unit/auth/authApi.test.ts](../frontend/tests/unit/auth/authApi.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-FRONT-AUTH-04 | getSession renvoie la session, ou null si non connecté (401) | [authApi.test.ts:9](../frontend/tests/unit/auth/authApi.test.ts#L9) | ✅ Réussi |
| UT-FRONT-AUTH-05 | une panne n’est pas prise pour une absence de session | [authApi.test.ts:17](../frontend/tests/unit/auth/authApi.test.ts#L17) | ✅ Réussi |
| UT-FRONT-AUTH-06 | une erreur 4xx n’est pas réessayée, une panne l’est une fois | [authApi.test.ts:25](../frontend/tests/unit/auth/authApi.test.ts#L25) | ✅ Réussi |

#### forms.test.tsx : UT-FRONT-AUTH : page Connexion · UT-FRONT-AUTH : page Inscription · UT-FRONT-AUTH : page Profil

Fichier : [frontend/tests/unit/auth/forms.test.tsx](../frontend/tests/unit/auth/forms.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-FRONT-AUTH-21 | champs vides → erreurs sous les champs, focus sur le premier, aucun appel | [forms.test.tsx:28](../frontend/tests/unit/auth/forms.test.tsx#L28) | ✅ Réussi |
| UT-FRONT-AUTH-22 | envoie l’e-mail normalisé | [forms.test.tsx:43](../frontend/tests/unit/auth/forms.test.tsx#L43) | ✅ Réussi |
| UT-FRONT-AUTH-23 | réponse … → message du serveur, saisie conservée _(paramétré)_ | [forms.test.tsx:55](../frontend/tests/unit/auth/forms.test.tsx#L55) | ✅ Réussi (2 variantes) |
| UT-FRONT-AUTH-24 | serveur injoignable → message explicite, nouvel essai possible | [forms.test.tsx:70](../frontend/tests/unit/auth/forms.test.tsx#L70) | ✅ Réussi |
| UT-FRONT-AUTH-25 | bouton désactivé pendant l’envoi, une seule requête | [forms.test.tsx:82](../frontend/tests/unit/auth/forms.test.tsx#L82) | ✅ Réussi |
| UT-FRONT-AUTH-26 | autocomplete adapté aux gestionnaires de mots de passe | [forms.test.tsx:94](../frontend/tests/unit/auth/forms.test.tsx#L94) | ✅ Réussi |
| UT-FRONT-AUTH-27 | crée le compte (sans envoyer la confirmation) et connecte | [forms.test.tsx:115](../frontend/tests/unit/auth/forms.test.tsx#L115) | ✅ Réussi |
| UT-FRONT-AUTH-28 | confirmation différente → erreur sous la confirmation, aucun appel | [forms.test.tsx:128](../frontend/tests/unit/auth/forms.test.tsx#L128) | ✅ Réussi |
| UT-FRONT-AUTH-29 | e-mail déjà utilisé (409) → erreur sous le champ e-mail | [forms.test.tsx:139](../frontend/tests/unit/auth/forms.test.tsx#L139) | ✅ Réussi |
| UT-FRONT-AUTH-30 | erreurs de validation du serveur affichées sous leurs champs | [forms.test.tsx:150](../frontend/tests/unit/auth/forms.test.tsx#L150) | ✅ Réussi |
| UT-FRONT-AUTH-31 | affiche les informations du compte | [forms.test.tsx:181](../frontend/tests/unit/auth/forms.test.tsx#L181) | ✅ Réussi |
| UT-FRONT-AUTH-32 | n’envoie que le champ modifié et met à jour la barre de navigation | [forms.test.tsx:189](../frontend/tests/unit/auth/forms.test.tsx#L189) | ✅ Réussi |
| UT-FRONT-AUTH-33 | sans modification, aucun appel | [forms.test.tsx:204](../frontend/tests/unit/auth/forms.test.tsx#L204) | ✅ Réussi |
| UT-FRONT-AUTH-34 | e-mail déjà pris (409) → erreur sous le champ | [forms.test.tsx:213](../frontend/tests/unit/auth/forms.test.tsx#L213) | ✅ Réussi |
| UT-FRONT-AUTH-35 | change le mot de passe puis vide les champs | [forms.test.tsx:223](../frontend/tests/unit/auth/forms.test.tsx#L223) | ✅ Réussi |
| UT-FRONT-AUTH-36 | mot de passe actuel incorrect (401) → erreur sous le champ, session conservée | [forms.test.tsx:238](../frontend/tests/unit/auth/forms.test.tsx#L238) | ✅ Réussi |
| UT-FRONT-AUTH-37 | session expirée pendant l’enregistrement → retour à la connexion | [forms.test.tsx:254](../frontend/tests/unit/auth/forms.test.tsx#L254) | ✅ Réussi |
| UT-FRONT-AUTH-38 | nouveau mot de passe trop faible ou non confirmé → aucun appel | [forms.test.tsx:265](../frontend/tests/unit/auth/forms.test.tsx#L265) | ✅ Réussi |

#### redirect.test.ts : UT-FRONT-AUTH : destination après connexion

Fichier : [frontend/tests/unit/auth/redirect.test.ts](../frontend/tests/unit/auth/redirect.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-FRONT-AUTH-01 | accepte le chemin interne … _(paramétré)_ | [redirect.test.ts:5](../frontend/tests/unit/auth/redirect.test.ts#L5) | ✅ Réussi (3 variantes) |
| UT-FRONT-AUTH-02 | refuse … et renvoie à l’accueil _(paramétré)_ | [redirect.test.ts:12](../frontend/tests/unit/auth/redirect.test.ts#L12) | ✅ Réussi (10 variantes) |
| UT-FRONT-AUTH-03 | sans état de navigation, renvoie à l’accueil | [redirect.test.ts:27](../frontend/tests/unit/auth/redirect.test.ts#L27) | ✅ Réussi |

#### session.test.tsx : UT-FRONT-AUTH : accès aux pages · UT-FRONT-AUTH : fin de session · UT-FRONT-AUTH : barre de navigation

Fichier : [frontend/tests/unit/auth/session.test.tsx](../frontend/tests/unit/auth/session.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-FRONT-AUTH-07 | attend la vérification de la session avant d’afficher ou de rediriger | [session.test.tsx:36](../frontend/tests/unit/auth/session.test.tsx#L36) | ✅ Réussi |
| UT-FRONT-AUTH-08 | non connecté → /login, puis retour à la page demandée | [session.test.tsx:45](../frontend/tests/unit/auth/session.test.tsx#L45) | ✅ Réussi |
| UT-FRONT-AUTH-09 | la page demandée est conservée en passant par l’inscription | [session.test.tsx:66](../frontend/tests/unit/auth/session.test.tsx#L66) | ✅ Réussi |
| UT-FRONT-AUTH-10 | déjà connecté, … redirige vers l’accueil _(paramétré)_ | [session.test.tsx:84](../frontend/tests/unit/auth/session.test.tsx#L84) | ✅ Réussi (2 variantes) |
| UT-FRONT-AUTH-11 | … → erreur et bouton Réessayer, sans redirection _(paramétré)_ | [session.test.tsx:94](../frontend/tests/unit/auth/session.test.tsx#L94) | ✅ Réussi (2 variantes) |
| UT-FRONT-AUTH-12 | useAuth hors de &lt;AuthProvider&gt; lève une erreur explicite | [session.test.tsx:110](../frontend/tests/unit/auth/session.test.tsx#L110) | ✅ Réussi |
| UT-FRONT-AUTH-13 | session expirée pendant l’utilisation → /login puis retour à la page | [session.test.tsx:121](../frontend/tests/unit/auth/session.test.tsx#L121) | ✅ Réussi |
| UT-FRONT-AUTH-14 | un 401 alors que la session est encore valide ne déconnecte pas | [session.test.tsx:145](../frontend/tests/unit/auth/session.test.tsx#L145) | ✅ Réussi |
| UT-FRONT-AUTH-39 | l’expiration est détectée même si une page lit queryKeys.me à sa façon | [session.test.tsx:160](../frontend/tests/unit/auth/session.test.tsx#L160) | ✅ Réussi |
| UT-FRONT-AUTH-15 | la déconnexion vide le cache et la connexion suivante repart de l’accueil | [session.test.tsx:182](../frontend/tests/unit/auth/session.test.tsx#L182) | ✅ Réussi |
| UT-FRONT-AUTH-16 | si la déconnexion échoue, l’utilisateur reste connecté et en est informé | [session.test.tsx:204](../frontend/tests/unit/auth/session.test.tsx#L204) | ✅ Réussi |
| UT-FRONT-AUTH-17 | la connexion vide les données laissées en cache | [session.test.tsx:220](../frontend/tests/unit/auth/session.test.tsx#L220) | ✅ Réussi |
| UT-FRONT-AUTH-18 | autre compte connecté dans un autre onglet → données remplacées au retour | [session.test.tsx:235](../frontend/tests/unit/auth/session.test.tsx#L235) | ✅ Réussi |
| UT-FRONT-AUTH-19 | masquée si non connecté, y compris le bouton de menu | [session.test.tsx:254](../frontend/tests/unit/auth/session.test.tsx#L254) | ✅ Réussi |
| UT-FRONT-AUTH-20 | le menu mobile propose aussi le profil et la déconnexion | [session.test.tsx:264](../frontend/tests/unit/auth/session.test.tsx#L264) | ✅ Réussi |

#### ProjectDetailPage.test.tsx : UT-FRONT-PROJ : page Détail d’un projet · UT-FRONT-MEMB : onglet Membres

Fichier : [frontend/tests/unit/projects/ProjectDetailPage.test.tsx](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-FRONT-PROJ-06 | affiche les informations et charge les tâches du projet | [ProjectDetailPage.test.tsx:62](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L62) | ✅ Réussi |
| UT-FRONT-PROJ-07 | 404 → « Projet introuvable », sans nouvelle tentative | [ProjectDetailPage.test.tsx:81](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L81) | ✅ Réussi |
| UT-FRONT-PROJ-08 | un MEMBER ne voit ni modification, ni suppression, ni gestion des membres | [ProjectDetailPage.test.tsx:92](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L92) | ✅ Réussi |
| UT-FRONT-PROJ-09 | les onglets s’utilisent au clavier et sont gardés dans l’URL | [ProjectDetailPage.test.tsx:104](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L104) | ✅ Réussi |
| UT-FRONT-PROJ-10 | modification : formulaire pré-rempli, PATCH, page à jour | [ProjectDetailPage.test.tsx:122](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L122) | ✅ Réussi |
| UT-FRONT-PROJ-11 | suppression : la confirmation annonce les tâches, puis retour à la liste | [ProjectDetailPage.test.tsx:151](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L151) | ✅ Réussi |
| UT-FRONT-PROJ-12 | ajout rapide d’une tâche : titre obligatoire, puis POST avec projectId | [ProjectDetailPage.test.tsx:169](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L169) | ✅ Réussi |
| UT-FRONT-PROJ-13 | plus de 20 tâches → pagination | [ProjectDetailPage.test.tsx:188](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L188) | ✅ Réussi |
| UT-FRONT-MEMB-01 | ajout : e-mail vérifié côté client, puis POST et champ vidé | [ProjectDetailPage.test.tsx:199](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L199) | ✅ Réussi |
| UT-FRONT-MEMB-02 | ajout refusé (…) → message sous l’e-mail _(paramétré)_ | [ProjectDetailPage.test.tsx:226](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L226) | ✅ Réussi (2 variantes) |
| UT-FRONT-MEMB-03 | changement de rôle d’un membre (PATCH) sans confirmation | [ProjectDetailPage.test.tsx:241](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L241) | ✅ Réussi |
| UT-FRONT-MEMB-04 | abandonner son propre rôle demande confirmation ; 409 → message affiché | [ProjectDetailPage.test.tsx:260](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L260) | ✅ Réussi |
| UT-FRONT-MEMB-05 | retrait d’un membre après confirmation | [ProjectDetailPage.test.tsx:280](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L280) | ✅ Réussi |
| UT-FRONT-MEMB-06 | quitter le projet → retour à la liste, sans recharger le projet | [ProjectDetailPage.test.tsx:301](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L301) | ✅ Réussi |
| UT-FRONT-MEMB-07 | dernier administrateur : quitter est refusé (409) et expliqué dans la page | [ProjectDetailPage.test.tsx:316](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L316) | ✅ Réussi |
| UT-FRONT-MEMB-08 | utilisateur connecté inconnu → page utilisable, un seul appel à /auth/me | [ProjectDetailPage.test.tsx:330](../frontend/tests/unit/projects/ProjectDetailPage.test.tsx#L330) | ✅ Réussi |

#### ProjectsPage.test.tsx : UT-FRONT-PROJ : page Projets

Fichier : [frontend/tests/unit/projects/ProjectsPage.test.tsx](../frontend/tests/unit/projects/ProjectsPage.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-FRONT-PROJ-01 | affiche une carte par projet : rôle, membres, compteurs, date de fin | [ProjectsPage.test.tsx:10](../frontend/tests/unit/projects/ProjectsPage.test.tsx#L10) | ✅ Réussi |
| UT-FRONT-PROJ-02 | aucun projet → invitation à en créer un | [ProjectsPage.test.tsx:50](../frontend/tests/unit/projects/ProjectsPage.test.tsx#L50) | ✅ Réussi |
| UT-FRONT-PROJ-03 | erreur de chargement → message, puis Réessayer recharge la liste | [ProjectsPage.test.tsx:56](../frontend/tests/unit/projects/ProjectsPage.test.tsx#L56) | ✅ Réussi |
| UT-FRONT-PROJ-04 | création : nom obligatoire côté client, puis POST, notification et liste à jour | [ProjectsPage.test.tsx:73](../frontend/tests/unit/projects/ProjectsPage.test.tsx#L73) | ✅ Réussi |
| UT-FRONT-PROJ-05 | les erreurs du serveur s’affichent sous le champ ou en tête du formulaire | [ProjectsPage.test.tsx:103](../frontend/tests/unit/projects/ProjectsPage.test.tsx#L103) | ✅ Réussi |

#### TasksPage.test.tsx : UT-FRONT-TASKS : page Tâches · UT-FRONT-ASSIGN : projet, responsable et droits

Fichier : [frontend/tests/unit/tasks/TasksPage.test.tsx](../frontend/tests/unit/tasks/TasksPage.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-FRONT-TASKS-01 | affiche les tâches avec leurs badges et le nombre total | [TasksPage.test.tsx:82](../frontend/tests/unit/tasks/TasksPage.test.tsx#L82) | ✅ Réussi |
| UT-FRONT-TASKS-02 | liste vide sans filtre → invitation à créer une tâche | [TasksPage.test.tsx:105](../frontend/tests/unit/tasks/TasksPage.test.tsx#L105) | ✅ Réussi |
| UT-FRONT-TASKS-03 | aucun résultat avec filtres → message dédié et réinitialisation | [TasksPage.test.tsx:112](../frontend/tests/unit/tasks/TasksPage.test.tsx#L112) | ✅ Réussi |
| UT-FRONT-TASKS-04 | erreur de chargement → message lisible et bouton Réessayer | [TasksPage.test.tsx:123](../frontend/tests/unit/tasks/TasksPage.test.tsx#L123) | ✅ Réussi |
| UT-FRONT-TASKS-05 | les filtres sont écrits dans l’URL et envoyés à l’API | [TasksPage.test.tsx:138](../frontend/tests/unit/tasks/TasksPage.test.tsx#L138) | ✅ Réussi |
| UT-FRONT-TASKS-06 | la recherche est appliquée après la saisie (anti-rebond) | [TasksPage.test.tsx:154](../frontend/tests/unit/tasks/TasksPage.test.tsx#L154) | ✅ Réussi |
| UT-FRONT-TASKS-07 | création : validation côté client, puis POST et notification | [TasksPage.test.tsx:168](../frontend/tests/unit/tasks/TasksPage.test.tsx#L168) | ✅ Réussi |
| UT-FRONT-TASKS-08 | les erreurs de validation du serveur s’affichent sous le champ | [TasksPage.test.tsx:206](../frontend/tests/unit/tasks/TasksPage.test.tsx#L206) | ✅ Réussi |
| UT-FRONT-TASKS-09 | modification : le formulaire est pré-rempli puis envoie un PATCH | [TasksPage.test.tsx:233](../frontend/tests/unit/tasks/TasksPage.test.tsx#L233) | ✅ Réussi |
| UT-FRONT-TASKS-10 | changement de statut direct depuis la liste (PATCH status) | [TasksPage.test.tsx:259](../frontend/tests/unit/tasks/TasksPage.test.tsx#L259) | ✅ Réussi |
| UT-FRONT-TASKS-11 | suppression avec confirmation ; Annuler n’envoie rien | [TasksPage.test.tsx:280](../frontend/tests/unit/tasks/TasksPage.test.tsx#L280) | ✅ Réussi |
| UT-FRONT-TASKS-12 | suppression refusée par le serveur (403) → notification d’erreur | [TasksPage.test.tsx:307](../frontend/tests/unit/tasks/TasksPage.test.tsx#L307) | ✅ Réussi |
| UT-FRONT-TASKS-13 | pagination : Suivant passe à la page 2 dans l’URL | [TasksPage.test.tsx:330](../frontend/tests/unit/tasks/TasksPage.test.tsx#L330) | ✅ Réussi |
| UT-FRONT-ASSIGN-01 | créer une tâche de projet attribuée à un membre | [TasksPage.test.tsx:382](../frontend/tests/unit/tasks/TasksPage.test.tsx#L382) | ✅ Réussi |
| UT-FRONT-ASSIGN-02 | changer de projet efface le responsable choisi | [TasksPage.test.tsx:409](../frontend/tests/unit/tasks/TasksPage.test.tsx#L409) | ✅ Réussi |
| UT-FRONT-ASSIGN-03 | filtrer par projet puis par un de ses membres | [TasksPage.test.tsx:434](../frontend/tests/unit/tasks/TasksPage.test.tsx#L434) | ✅ Réussi |
| UT-FRONT-ASSIGN-04 | les actions interdites ne sont pas proposées | [TasksPage.test.tsx:455](../frontend/tests/unit/tasks/TasksPage.test.tsx#L455) | ✅ Réussi |

#### taskFilters.test.ts : UT-FRONT-FILTER : filtres de la page Tâches (URL) · UT-FRONT-API : utilitaires

Fichier : [frontend/tests/unit/tasks/taskFilters.test.ts](../frontend/tests/unit/tasks/taskFilters.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-FRONT-FILTER-01 | lit et convertit les filtres valides | [taskFilters.test.ts:15](../frontend/tests/unit/tasks/taskFilters.test.ts#L15) | ✅ Réussi |
| UT-FRONT-FILTER-02 | ignore les valeurs invalides ou vides au lieu de planter | [taskFilters.test.ts:32](../frontend/tests/unit/tasks/taskFilters.test.ts#L32) | ✅ Réussi |
| UT-FRONT-FILTER-03 | supprime les valeurs par défaut (page 1, tri par dernière modification) | [taskFilters.test.ts:38](../frontend/tests/unit/tasks/taskFilters.test.ts#L38) | ✅ Réussi |
| UT-FRONT-FILTER-04 | bornes de dates incohérentes : la date de fin est ignorée | [taskFilters.test.ts:42](../frontend/tests/unit/tasks/taskFilters.test.ts#L42) | ✅ Réussi |
| UT-FRONT-FILTER-05 | aller-retour URL → filtres → URL stable et sans valeurs vides | [taskFilters.test.ts:46](../frontend/tests/unit/tasks/taskFilters.test.ts#L46) | ✅ Réussi |
| UT-FRONT-FILTER-06 | changer un filtre revient à la page 1 ; changer de page la conserve | [taskFilters.test.ts:52](../frontend/tests/unit/tasks/taskFilters.test.ts#L52) | ✅ Réussi |
| UT-FRONT-FILTER-07 | compte les filtres actifs, sans le tri ni la page | [taskFilters.test.ts:63](../frontend/tests/unit/tasks/taskFilters.test.ts#L63) | ✅ Réussi |
| UT-FRONT-API-01 | toQueryString ignore les valeurs vides | [taskFilters.test.ts:70](../frontend/tests/unit/tasks/taskFilters.test.ts#L70) | ✅ Réussi |
| UT-FRONT-API-02 | formatDueDate affiche la date en français, sans décalage de fuseau | [taskFilters.test.ts:77](../frontend/tests/unit/tasks/taskFilters.test.ts#L77) | ✅ Réussi |
| UT-FRONT-API-03 | errorMessage traduit les erreurs courantes | [taskFilters.test.ts:82](../frontend/tests/unit/tasks/taskFilters.test.ts#L82) | ✅ Réussi |
| UT-FRONT-API-04 | fieldErrorsFrom indexe les erreurs de validation par champ | [taskFilters.test.ts:91](../frontend/tests/unit/tasks/taskFilters.test.ts#L91) | ✅ Réussi |

#### Button.test.tsx : UT-UI-BTN : Button

Fichier : [frontend/tests/unit/ui/Button.test.tsx](../frontend/tests/unit/ui/Button.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-UI-BTN-01 | est de type "button" par défaut (pas de soumission accidentelle) | [Button.test.tsx:7](../frontend/tests/unit/ui/Button.test.tsx#L7) | ✅ Réussi |
| UT-UI-BTN-02 | appelle onClick au clic | [Button.test.tsx:12](../frontend/tests/unit/ui/Button.test.tsx#L12) | ✅ Réussi |
| UT-UI-BTN-03 | en chargement, est désactivé, aria-busy et affiche un spinner | [Button.test.tsx:19](../frontend/tests/unit/ui/Button.test.tsx#L19) | ✅ Réussi |
| UT-UI-BTN-04 | disabled empêche le clic | [Button.test.tsx:34](../frontend/tests/unit/ui/Button.test.tsx#L34) | ✅ Réussi |
| UT-UI-BTN-05 | la variante danger applique le style rouge et type="submit" est respecté | [Button.test.tsx:45](../frontend/tests/unit/ui/Button.test.tsx#L45) | ✅ Réussi |

#### FormField.test.tsx : UT-UI-FIELD : FormField

Fichier : [frontend/tests/unit/ui/FormField.test.tsx](../frontend/tests/unit/ui/FormField.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-UI-FIELD-01 | relie le libellé au contrôle | [FormField.test.tsx:6](../frontend/tests/unit/ui/FormField.test.tsx#L6) | ✅ Réussi |
| UT-UI-FIELD-02 | affiche l’erreur, la relie via aria-describedby et marque le champ invalide | [FormField.test.tsx:11](../frontend/tests/unit/ui/FormField.test.tsx#L11) | ✅ Réussi |
| UT-UI-FIELD-03 | sans erreur, affiche l’aide comme description | [FormField.test.tsx:26](../frontend/tests/unit/ui/FormField.test.tsx#L26) | ✅ Réussi |
| UT-UI-FIELD-04 | required affiche un astérisque et pose aria-required | [FormField.test.tsx:36](../frontend/tests/unit/ui/FormField.test.tsx#L36) | ✅ Réussi |
| UT-UI-FIELD-05 | utilise l’id imposé | [FormField.test.tsx:46](../frontend/tests/unit/ui/FormField.test.tsx#L46) | ✅ Réussi |

#### Modal.test.tsx : UT-UI-MODAL : Modal · UT-UI-CONFIRM : ConfirmDialog

Fichier : [frontend/tests/unit/ui/Modal.test.tsx](../frontend/tests/unit/ui/Modal.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-UI-MODAL-01 | fermée, ne rend rien | [Modal.test.tsx:26](../frontend/tests/unit/ui/Modal.test.tsx#L26) | ✅ Réussi |
| UT-UI-MODAL-02 | ouverte, est un dialog modal nommé par son titre, focus sur le premier élément | [Modal.test.tsx:35](../frontend/tests/unit/ui/Modal.test.tsx#L35) | ✅ Réussi |
| UT-UI-MODAL-03 | Échap ferme et rend le focus au bouton d’origine | [Modal.test.tsx:44](../frontend/tests/unit/ui/Modal.test.tsx#L44) | ✅ Réussi |
| UT-UI-MODAL-04 | le clic sur le fond et le bouton Fermer ferment la fenêtre | [Modal.test.tsx:54](../frontend/tests/unit/ui/Modal.test.tsx#L54) | ✅ Réussi |
| UT-UI-MODAL-05 | le focus reste piégé dans la fenêtre (Tab / Maj+Tab) | [Modal.test.tsx:66](../frontend/tests/unit/ui/Modal.test.tsx#L66) | ✅ Réussi |
| UT-UI-MODAL-06 | non fermable (dismissible=false) : Échap et fond sans effet, pas de bouton Fermer | [Modal.test.tsx:81](../frontend/tests/unit/ui/Modal.test.tsx#L81) | ✅ Réussi |
| UT-UI-CONFIRM-01 | affiche le titre et le message | [Modal.test.tsx:102](../frontend/tests/unit/ui/Modal.test.tsx#L102) | ✅ Réussi |
| UT-UI-CONFIRM-02 | Confirmer appelle onConfirm, Annuler appelle onCancel | [Modal.test.tsx:109](../frontend/tests/unit/ui/Modal.test.tsx#L109) | ✅ Réussi |
| UT-UI-CONFIRM-03 | en chargement, les boutons sont bloqués et Échap ne ferme pas | [Modal.test.tsx:129](../frontend/tests/unit/ui/Modal.test.tsx#L129) | ✅ Réussi |

#### Toast.test.tsx : UT-UI-TOAST : Toast / useToast

Fichier : [frontend/tests/unit/ui/Toast.test.tsx](../frontend/tests/unit/ui/Toast.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-UI-TOAST-01 | toast.success affiche un message poli (role="status") | [Toast.test.tsx:21](../frontend/tests/unit/ui/Toast.test.tsx#L21) | ✅ Réussi |
| UT-UI-TOAST-02 | toast.error est annoncé immédiatement (role="alert") | [Toast.test.tsx:31](../frontend/tests/unit/ui/Toast.test.tsx#L31) | ✅ Réussi |
| UT-UI-TOAST-03 | le bouton de fermeture retire la notification | [Toast.test.tsx:41](../frontend/tests/unit/ui/Toast.test.tsx#L41) | ✅ Réussi |
| UT-UI-TOAST-04 | disparaît automatiquement après la durée prévue | [Toast.test.tsx:52](../frontend/tests/unit/ui/Toast.test.tsx#L52) | ✅ Réussi |
| UT-UI-TOAST-05 | plusieurs notifications s’empilent | [Toast.test.tsx:67](../frontend/tests/unit/ui/Toast.test.tsx#L67) | ✅ Réussi |
| UT-UI-TOAST-06 | useToast hors du provider lève une erreur explicite | [Toast.test.tsx:79](../frontend/tests/unit/ui/Toast.test.tsx#L79) | ✅ Réussi |

#### display.test.tsx : UT-UI-BADGE : Badge · UT-UI-EMPTY : EmptyState · UT-UI-SPINNER : Spinner

Fichier : [frontend/tests/unit/ui/display.test.tsx](../frontend/tests/unit/ui/display.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-UI-BADGE-01 | affiche son contenu avec le ton demandé (neutral par défaut) | [display.test.tsx:14](../frontend/tests/unit/ui/display.test.tsx#L14) | ✅ Réussi |
| UT-UI-BADGE-02 | statut … → « … » (…) _(paramétré)_ | [display.test.tsx:25](../frontend/tests/unit/ui/display.test.tsx#L25) | ✅ Réussi (3 variantes) |
| UT-UI-BADGE-03 | priorité … → « … » (…) _(paramétré)_ | [display.test.tsx:34](../frontend/tests/unit/ui/display.test.tsx#L34) | ✅ Réussi (3 variantes) |
| UT-UI-BADGE-04 | DueBadge : « En retard » prime sur « Échéance proche », rien sinon | [display.test.tsx:43](../frontend/tests/unit/ui/display.test.tsx#L43) | ✅ Réussi |
| UT-UI-EMPTY-01 | affiche le titre, la description et l’action | [display.test.tsx:57](../frontend/tests/unit/ui/display.test.tsx#L57) | ✅ Réussi |
| UT-UI-EMPTY-02 | sans description ni action, n’affiche que le titre | [display.test.tsx:70](../frontend/tests/unit/ui/display.test.tsx#L70) | ✅ Réussi |
| UT-UI-SPINNER-01 | est annoncé aux lecteurs d’écran avec un libellé par défaut | [display.test.tsx:78](../frontend/tests/unit/ui/display.test.tsx#L78) | ✅ Réussi |
| UT-UI-SPINNER-02 | accepte un libellé et une taille personnalisés | [display.test.tsx:83](../frontend/tests/unit/ui/display.test.tsx#L83) | ✅ Réussi |

#### fields.test.tsx : UT-UI-INPUT : Input · UT-UI-TEXTAREA : Textarea · UT-UI-SELECT : Select

Fichier : [frontend/tests/unit/ui/fields.test.tsx](../frontend/tests/unit/ui/fields.test.tsx)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| UT-UI-INPUT-01 | transmet la saisie via onChange | [fields.test.tsx:8](../frontend/tests/unit/ui/fields.test.tsx#L8) | ✅ Réussi |
| UT-UI-INPUT-02 | invalid pose aria-invalid et la bordure rouge | [fields.test.tsx:16](../frontend/tests/unit/ui/fields.test.tsx#L16) | ✅ Réussi |
| UT-UI-INPUT-03 | sans erreur, pas d’aria-invalid ; le ref est transmis | [fields.test.tsx:23](../frontend/tests/unit/ui/fields.test.tsx#L23) | ✅ Réussi |
| UT-UI-TEXTAREA-01 | saisie multiligne et 4 lignes par défaut | [fields.test.tsx:32](../frontend/tests/unit/ui/fields.test.tsx#L32) | ✅ Réussi |
| UT-UI-TEXTAREA-02 | invalid pose aria-invalid | [fields.test.tsx:40](../frontend/tests/unit/ui/fields.test.tsx#L40) | ✅ Réussi |
| UT-UI-SELECT-01 | affiche le placeholder (valeur vide) puis les options | [fields.test.tsx:52](../frontend/tests/unit/ui/fields.test.tsx#L52) | ✅ Réussi |
| UT-UI-SELECT-02 | sélectionner une option déclenche onChange avec sa valeur | [fields.test.tsx:59](../frontend/tests/unit/ui/fields.test.tsx#L59) | ✅ Réussi |
| UT-UI-SELECT-03 | invalid pose aria-invalid | [fields.test.tsx:66](../frontend/tests/unit/ui/fields.test.tsx#L66) | ✅ Réussi |

## 4. Tests d'intégration

### access.test.ts : Règles d’accès partagées

Fichier : [backend/tests/integration/access.test.ts](../backend/tests/integration/access.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| IT-ACCESS-01 | accessibleTasksWhere : créateur, assigné et membres du projet voient la tâche ; un étranger non | [access.test.ts:16](../backend/tests/integration/access.test.ts#L16) | ✅ Réussi |
| IT-ACCESS-02 | project.policy : distingue admin, membre et non-membre | [access.test.ts:41](../backend/tests/integration/access.test.ts#L41) | ✅ Réussi |
| IT-ACCESS-03 | les échéances sont stockées comme des dates sans heure | [access.test.ts:54](../backend/tests/integration/access.test.ts#L54) | ✅ Réussi |

### auth.test.ts : IT-AUTH : inscription (POST /api/auth/register) · IT-AUTH : connexion (POST /api/auth/login) · IT-AUTH : session (GET /api/auth/me, POST /api/auth/logout)

Fichier : [backend/tests/integration/auth.test.ts](../backend/tests/integration/auth.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| IT-AUTH-01 | crée le compte (201), hashe le mot de passe et ouvre la session | [auth.test.ts:39](../backend/tests/integration/auth.test.ts#L39) | ✅ Réussi |
| IT-AUTH-02 | e-mail déjà utilisé, quelle que soit la casse → 409 sans cookie | [auth.test.ts:63](../backend/tests/integration/auth.test.ts#L63) | ✅ Réussi |
| IT-AUTH-03 | inscriptions simultanées avec le même e-mail → un seul 201, les autres 409 | [auth.test.ts:76](../backend/tests/integration/auth.test.ts#L76) | ✅ Réussi |
| IT-AUTH-04 | données invalides → 400 avec le détail de chaque champ | [auth.test.ts:83](../backend/tests/integration/auth.test.ts#L83) | ✅ Réussi |
| IT-AUTH-05 | corps absent ou nom contenant un octet nul → 400 (jamais 500) | [auth.test.ts:96](../backend/tests/integration/auth.test.ts#L96) | ✅ Réussi |
| IT-AUTH-06 | les champs non prévus (id, passwordHash) sont ignorés | [auth.test.ts:104](../backend/tests/integration/auth.test.ts#L104) | ✅ Réussi |
| IT-AUTH-07 | identifiants corrects → 200, utilisateur public et cookie de session | [auth.test.ts:113](../backend/tests/integration/auth.test.ts#L113) | ✅ Réussi |
| IT-AUTH-08 | e-mail inconnu et mauvais mot de passe donnent exactement la même réponse | [auth.test.ts:132](../backend/tests/integration/auth.test.ts#L132) | ✅ Réussi |
| IT-AUTH-09 | un e-mail inconnu coûte aussi une comparaison bcrypt au coût de production | [auth.test.ts:145](../backend/tests/integration/auth.test.ts#L145) | ✅ Réussi |
| IT-AUTH-10 | champs manquants → 400 | [auth.test.ts:154](../backend/tests/integration/auth.test.ts#L154) | ✅ Réussi |
| IT-AUTH-11 | la 6e tentative après 5 échecs renvoie 429, même avec le bon mot de passe | [auth.test.ts:163](../backend/tests/integration/auth.test.ts#L163) | ✅ Réussi |
| IT-AUTH-12 | 10 tentatives simultanées → 5 vérifiées, 5 bloquées | [auth.test.ts:181](../backend/tests/integration/auth.test.ts#L181) | ✅ Réussi |
| IT-AUTH-13 | les connexions réussies ne sont pas comptées | [auth.test.ts:194](../backend/tests/integration/auth.test.ts#L194) | ✅ Réussi |
| IT-AUTH-14 | en production, le cookie est marqué Secure | [auth.test.ts:203](../backend/tests/integration/auth.test.ts#L203) | ✅ Réussi |
| IT-AUTH-15 | /me renvoie l’utilisateur connecté, sans passwordHash | [auth.test.ts:214](../backend/tests/integration/auth.test.ts#L214) | ✅ Réussi |
| IT-AUTH-16 | /me sans session valide → 401 | [auth.test.ts:232](../backend/tests/integration/auth.test.ts#L232) | ✅ Réussi |
| IT-AUTH-17 | logout répond 204 et supprime le cookie, même sans session | [auth.test.ts:241](../backend/tests/integration/auth.test.ts#L241) | ✅ Réussi |
| IT-AUTH-18 | parcours complet : inscription → /me → déconnexion → 401 → connexion | [auth.test.ts:252](../backend/tests/integration/auth.test.ts#L252) | ✅ Réussi |

### dashboard.test.ts : IT-DASH : accès (GET /api/dashboard) · IT-DASH : compteurs par statut · IT-DASH : périmètre (même visibilité que GET /api/tasks) · IT-DASH : échéances · IT-DASH : cohérence avec GET /api/tasks

Fichier : [backend/tests/integration/dashboard.test.ts](../backend/tests/integration/dashboard.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| IT-DASH-01 | sans session → 401 UNAUTHORIZED | [dashboard.test.ts:39](../backend/tests/integration/dashboard.test.ts#L39) | ✅ Réussi |
| IT-DASH-02 | aucune tâche → les trois compteurs à 0 et des listes vides | [dashboard.test.ts:48](../backend/tests/integration/dashboard.test.ts#L48) | ✅ Réussi |
| IT-DASH-03 | compte exactement les tâches de chaque statut | [dashboard.test.ts:58](../backend/tests/integration/dashboard.test.ts#L58) | ✅ Réussi |
| IT-DASH-04 | un statut sans tâche vaut 0 (la clé reste présente) | [dashboard.test.ts:67](../backend/tests/integration/dashboard.test.ts#L67) | ✅ Réussi |
| IT-DASH-05 | les compteurs suivent la création, le changement de statut et la suppression | [dashboard.test.ts:74](../backend/tests/integration/dashboard.test.ts#L74) | ✅ Réussi |
| IT-DASH-06 | les tâches d’autrui n’apparaissent ni dans les compteurs ni dans les listes | [dashboard.test.ts:98](../backend/tests/integration/dashboard.test.ts#L98) | ✅ Réussi |
| IT-DASH-07 | un membre voit les tâches de son projet, avec le nom du projet | [dashboard.test.ts:112](../backend/tests/integration/dashboard.test.ts#L112) | ✅ Réussi |
| IT-DASH-08 | une tâche assignée est visible par son responsable | [dashboard.test.ts:129](../backend/tests/integration/dashboard.test.ts#L129) | ✅ Réussi |
| IT-DASH-09 | créateur, responsable et membre à la fois → la tâche n’est comptée qu’une fois | [dashboard.test.ts:143](../backend/tests/integration/dashboard.test.ts#L143) | ✅ Réussi |
| IT-DASH-10 | limites de dates (hier, aujourd’hui, J+3, J+4, sans échéance) | [dashboard.test.ts:160](../backend/tests/integration/dashboard.test.ts#L160) | ✅ Réussi |
| IT-DASH-11 | une tâche terminée est comptée mais jamais en retard ni à échéance proche | [dashboard.test.ts:176](../backend/tests/integration/dashboard.test.ts#L176) | ✅ Réussi |
| IT-DASH-12 | les deux listes sont triées par échéance croissante | [dashboard.test.ts:188](../backend/tests/integration/dashboard.test.ts#L188) | ✅ Réussi |
| IT-DASH-13 | à échéance identique, l’ordre reste stable (par id) | [dashboard.test.ts:199](../backend/tests/integration/dashboard.test.ts#L199) | ✅ Réussi |
| IT-DASH-14 | compteurs et listes identiques à ceux de la liste filtrée | [dashboard.test.ts:210](../backend/tests/integration/dashboard.test.ts#L210) | ✅ Réussi |

### health.test.ts : Intégration - santé et base de données

Fichier : [backend/tests/integration/health.test.ts](../backend/tests/integration/health.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| IT-00a | GET /api/health renvoie 200 avec la vraie base PostgreSQL | [health.test.ts:13](../backend/tests/integration/health.test.ts#L13) | ✅ Réussi |
| IT-00b | le schéma est migré et la base de test est vide après reset | [health.test.ts:20](../backend/tests/integration/health.test.ts#L20) | ✅ Réussi |
| IT-00c | la contrainte d'unicité de l'email est appliquée en base | [health.test.ts:25](../backend/tests/integration/health.test.ts#L25) | ✅ Réussi |

### members.test.ts : IT-MEMB : authentification · IT-MEMB : liste (GET /members) · IT-MEMB : ajout (POST /members) · IT-MEMB : rôle (PATCH /members/:userId) · IT-MEMB : retrait et départ (DELETE /members/:userId) · IT-MEMB : accès concurrents

Fichier : [backend/tests/integration/members.test.ts](../backend/tests/integration/members.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| IT-MEMB-01 | toutes les routes membres exigent une session (401) | [members.test.ts:52](../backend/tests/integration/members.test.ts#L52) | ✅ Réussi |
| IT-MEMB-02 | un simple membre voit la liste, dans l’ordre d’arrivée | [members.test.ts:64](../backend/tests/integration/members.test.ts#L64) | ✅ Réussi |
| IT-MEMB-03 | non membre ou projet inexistant → 404 | [members.test.ts:81](../backend/tests/integration/members.test.ts#L81) | ✅ Réussi |
| IT-MEMB-04 | ajoute par e-mail (casse et espaces ignorés), rôle MEMBER par défaut (201) | [members.test.ts:90](../backend/tests/integration/members.test.ts#L90) | ✅ Réussi |
| IT-MEMB-05 | peut ajouter directement un ADMIN | [members.test.ts:106](../backend/tests/integration/members.test.ts#L106) | ✅ Réussi |
| IT-MEMB-06 | e-mail inconnu → 404 rattaché au champ e-mail | [members.test.ts:115](../backend/tests/integration/members.test.ts#L115) | ✅ Réussi |
| IT-MEMB-07 | déjà membre → 409, le rôle existant n’est pas modifié | [members.test.ts:122](../backend/tests/integration/members.test.ts#L122) | ✅ Réussi |
| IT-MEMB-08 | même ajout envoyé 5 fois en même temps → un 201, quatre 409, jamais de 500 | [members.test.ts:132](../backend/tests/integration/members.test.ts#L132) | ✅ Réussi |
| IT-MEMB-09 | corps invalide, … → 400 _(paramétré)_ | [members.test.ts:142](../backend/tests/integration/members.test.ts#L142) | ✅ Réussi (3 variantes) |
| IT-MEMB-10 | simple membre → 403 (sans révéler si l’e-mail existe), non membre → 404 | [members.test.ts:153](../backend/tests/integration/members.test.ts#L153) | ✅ Réussi |
| IT-MEMB-11 | un ADMIN promeut un membre, qui obtient aussitôt les droits | [members.test.ts:169](../backend/tests/integration/members.test.ts#L169) | ✅ Réussi |
| IT-MEMB-12 | rétrograder le dernier ADMIN → 409 ; possible dès qu’il y en a un second | [members.test.ts:179](../backend/tests/integration/members.test.ts#L179) | ✅ Réussi |
| IT-MEMB-13 | redonner le même rôle est sans effet (200), même au dernier ADMIN | [members.test.ts:193](../backend/tests/integration/members.test.ts#L193) | ✅ Réussi |
| IT-MEMB-14 | un MEMBER ne peut pas se promouvoir (403), un non membre reçoit 404 | [members.test.ts:200](../backend/tests/integration/members.test.ts#L200) | ✅ Réussi |
| IT-MEMB-15 | membre visé inconnu → 404, rôle absent ou invalide → 400 | [members.test.ts:208](../backend/tests/integration/members.test.ts#L208) | ✅ Réussi |
| IT-MEMB-16 | un ADMIN retire un membre, qui perd l’accès (204) | [members.test.ts:218](../backend/tests/integration/members.test.ts#L218) | ✅ Réussi |
| IT-MEMB-17 | ses tâches de CE projet sont désassignées, pas celles d’un autre projet | [members.test.ts:225](../backend/tests/integration/members.test.ts#L225) | ✅ Réussi |
| IT-MEMB-18 | un MEMBER quitte le projet lui-même, ses tâches sont désassignées | [members.test.ts:249](../backend/tests/integration/members.test.ts#L249) | ✅ Réussi |
| IT-MEMB-19 | un MEMBER ne peut retirer personne d’autre (403), un non membre reçoit 404 | [members.test.ts:258](../backend/tests/integration/members.test.ts#L258) | ✅ Réussi |
| IT-MEMB-20 | le dernier ADMIN ne peut pas partir (409) et garde ses tâches | [members.test.ts:266](../backend/tests/integration/members.test.ts#L266) | ✅ Réussi |
| IT-MEMB-21 | retirer quelqu’un qui n’est pas membre → 404 | [members.test.ts:276](../backend/tests/integration/members.test.ts#L276) | ✅ Réussi |
| IT-MEMB-22 | deux admins partent en même temps → un seul y arrive, il reste un ADMIN | [members.test.ts:293](../backend/tests/integration/members.test.ts#L293) | ✅ Réussi |
| IT-MEMB-23 | deux admins se rétrogradent l’un l’autre → le second a déjà perdu ses droits (403) | [members.test.ts:305](../backend/tests/integration/members.test.ts#L305) | ✅ Réussi |
| IT-MEMB-24 | deux admins se retirent l’un l’autre → le second n’est déjà plus membre (404) | [members.test.ts:317](../backend/tests/integration/members.test.ts#L317) | ✅ Réussi |
| IT-MEMB-25 | les droits sont relus après l’attente du verrou, pas avant | [members.test.ts:329](../backend/tests/integration/members.test.ts#L329) | ✅ Réussi |

### openapi.test.ts : IT-DOC : les réponses réelles respectent la spécification OpenAPI

Fichier : [backend/tests/integration/openapi.test.ts](../backend/tests/integration/openapi.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| IT-DOC-01 | réponse de succès de chacune des routes | [openapi.test.ts:40](../backend/tests/integration/openapi.test.ts#L40) | ✅ Réussi |
| IT-DOC-02 | principales réponses d’erreur | [openapi.test.ts:87](../backend/tests/integration/openapi.test.ts#L87) | ✅ Réussi |
| IT-DOC-03 | 429 après 5 échecs, avec Retry-After | [openapi.test.ts:135](../backend/tests/integration/openapi.test.ts#L135) | ✅ Réussi |

### projects.test.ts : IT-PROJ : authentification · IT-PROJ : création (POST /api/projects) · IT-PROJ : liste (GET /api/projects) · IT-PROJ : détail (GET /api/projects/:id) · IT-PROJ : modification (PATCH /api/projects/:id) · IT-PROJ : suppression (DELETE /api/projects/:id)

Fichier : [backend/tests/integration/projects.test.ts](../backend/tests/integration/projects.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| IT-PROJ-01 | toutes les routes projets exigent une session (401) | [projects.test.ts:27](../backend/tests/integration/projects.test.ts#L27) | ✅ Réussi |
| IT-PROJ-02 | crée un projet minimal, son créateur devient ADMIN (201) | [projects.test.ts:40](../backend/tests/integration/projects.test.ts#L40) | ✅ Réussi |
| IT-PROJ-03 | conserve la description et la date de fin (AAAA-MM-JJ) | [projects.test.ts:61](../backend/tests/integration/projects.test.ts#L61) | ✅ Réussi |
| IT-PROJ-04 | limites de longueur : 100 / 1000 caractères acceptés, un de plus refusé | [projects.test.ts:72](../backend/tests/integration/projects.test.ts#L72) | ✅ Réussi |
| IT-PROJ-05 | corps invalide, … → 400 _(paramétré)_ | [projects.test.ts:91](../backend/tests/integration/projects.test.ts#L91) | ✅ Réussi (5 variantes) |
| IT-PROJ-06 | aucun projet → liste vide | [projects.test.ts:107](../backend/tests/integration/projects.test.ts#L107) | ✅ Réussi |
| IT-PROJ-07 | seulement mes projets, avec mon rôle, les membres et les compteurs | [projects.test.ts:114](../backend/tests/integration/projects.test.ts#L114) | ✅ Réussi |
| IT-PROJ-08 | un simple membre voit le détail et les membres, sans donnée sensible | [projects.test.ts:148](../backend/tests/integration/projects.test.ts#L148) | ✅ Réussi |
| IT-PROJ-09 | projet inexistant ou non membre → même 404 | [projects.test.ts:185](../backend/tests/integration/projects.test.ts#L185) | ✅ Réussi |
| IT-PROJ-10 | un ADMIN modifie un seul champ, les autres sont conservés | [projects.test.ts:199](../backend/tests/integration/projects.test.ts#L199) | ✅ Réussi |
| IT-PROJ-11 | description vide et endDate null effacent les valeurs | [projects.test.ts:215](../backend/tests/integration/projects.test.ts#L215) | ✅ Réussi |
| IT-PROJ-12 | corps vide ou champ interdit → 400 | [projects.test.ts:225](../backend/tests/integration/projects.test.ts#L225) | ✅ Réussi |
| IT-PROJ-13 | simple membre → 403, non membre → 404, projet inchangé | [projects.test.ts:233](../backend/tests/integration/projects.test.ts#L233) | ✅ Réussi |
| IT-PROJ-14 | un ADMIN supprime le projet, ses tâches et ses membres, rien d’autre (204) | [projects.test.ts:252](../backend/tests/integration/projects.test.ts#L252) | ✅ Réussi |
| IT-PROJ-15 | simple membre → 403, non membre → 404, projet conservé | [projects.test.ts:269](../backend/tests/integration/projects.test.ts#L269) | ✅ Réussi |
| IT-PROJ-16 | deux suppressions simultanées → un 204 et un 404, jamais de 500 | [projects.test.ts:279](../backend/tests/integration/projects.test.ts#L279) | ✅ Réussi |

### requireAuth.test.ts : Middleware requireAuth

Fichier : [backend/tests/integration/requireAuth.test.ts](../backend/tests/integration/requireAuth.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| IT-REQAUTH-01 | laisse passer un utilisateur connecté et expose req.user (sans données sensibles) | [requireAuth.test.ts:27](../backend/tests/integration/requireAuth.test.ts#L27) | ✅ Réussi |
| IT-REQAUTH-02 | renvoie 401 sans cookie | [requireAuth.test.ts:38](../backend/tests/integration/requireAuth.test.ts#L38) | ✅ Réussi |
| IT-REQAUTH-03 | renvoie 401 avec un jeton signé par un autre secret | [requireAuth.test.ts:45](../backend/tests/integration/requireAuth.test.ts#L45) | ✅ Réussi |
| IT-REQAUTH-04 | renvoie 401 avec un jeton expiré | [requireAuth.test.ts:56](../backend/tests/integration/requireAuth.test.ts#L56) | ✅ Réussi |
| IT-REQAUTH-05 | renvoie 401 si l'utilisateur du jeton a été supprimé | [requireAuth.test.ts:68](../backend/tests/integration/requireAuth.test.ts#L68) | ✅ Réussi |
| IT-REQAUTH-06 | protège la route … dans l’application _(paramétré)_ | [requireAuth.test.ts:78](../backend/tests/integration/requireAuth.test.ts#L78) | ✅ Réussi (4 variantes) |

### seed.test.ts : IT-SEED : jeu de données de démonstration

Fichier : [backend/tests/integration/seed.test.ts](../backend/tests/integration/seed.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| IT-SEED-01 | remplace les données existantes par les comptes de démo, mot de passe utilisable | [seed.test.ts:19](../backend/tests/integration/seed.test.ts#L19) | ✅ Réussi |
| IT-SEED-02 | chaque projet a au moins un ADMIN ; les responsables sont membres du projet | [seed.test.ts:30](../backend/tests/integration/seed.test.ts#L30) | ✅ Réussi |
| IT-SEED-03 | les tâches personnelles ne sont assignées qu’à leur créateur | [seed.test.ts:41](../backend/tests/integration/seed.test.ts#L41) | ✅ Réussi |
| IT-SEED-04 | couvre tous les cas à montrer (statuts, priorités, retard, échéance proche, sans date) | [seed.test.ts:49](../backend/tests/integration/seed.test.ts#L49) | ✅ Réussi |
| IT-SEED-05 | est rejouable (même résultat la deuxième fois) | [seed.test.ts:65](../backend/tests/integration/seed.test.ts#L65) | ✅ Réussi |
| IT-SEED-06 | refuse de s’exécuter en production | [seed.test.ts:71](../backend/tests/integration/seed.test.ts#L71) | ✅ Réussi |

### tasks.test.ts : IT-TASK : authentification · IT-TASK : création (POST /api/tasks) · IT-TASK : détail (GET /api/tasks/:id) · IT-TASK : modification (PATCH /api/tasks/:id) · IT-TASK : suppression (DELETE /api/tasks/:id) · IT-TASK : liste, filtres, tri, pagination (GET /api/tasks) · IT-TASK : droits renvoyés, recherche littérale, accès simultanés

Fichier : [backend/tests/integration/tasks.test.ts](../backend/tests/integration/tasks.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| IT-TASK-01 | toutes les routes /api/tasks exigent une session (401) | [tasks.test.ts:40](../backend/tests/integration/tasks.test.ts#L40) | ✅ Réussi |
| IT-TASK-02 | crée une tâche personnelle avec les valeurs par défaut (201) | [tasks.test.ts:53](../backend/tests/integration/tasks.test.ts#L53) | ✅ Réussi |
| IT-TASK-03 | crée une tâche de projet complète, assignée à un membre | [tasks.test.ts:73](../backend/tests/integration/tasks.test.ts#L73) | ✅ Réussi |
| IT-TASK-04 | titre manquant ou trop long → 400 VALIDATION_ERROR avec le champ en cause | [tasks.test.ts:101](../backend/tests/integration/tasks.test.ts#L101) | ✅ Réussi |
| IT-TASK-05 | champs inconnus (creatorId) et valeurs invalides refusés (400) | [tasks.test.ts:118](../backend/tests/integration/tasks.test.ts#L118) | ✅ Réussi |
| IT-TASK-06 | projet dont on n’est pas membre → 403 | [tasks.test.ts:128](../backend/tests/integration/tasks.test.ts#L128) | ✅ Réussi |
| IT-TASK-07 | responsable non membre du projet → 400 BAD_REQUEST | [tasks.test.ts:139](../backend/tests/integration/tasks.test.ts#L139) | ✅ Réussi |
| IT-TASK-08 | tâche personnelle assignée à quelqu’un d’autre → 400 ; à soi-même → 201 | [tasks.test.ts:157](../backend/tests/integration/tasks.test.ts#L157) | ✅ Réussi |
| IT-TASK-09 | visible par le créateur, le responsable et les membres du projet | [tasks.test.ts:167](../backend/tests/integration/tasks.test.ts#L167) | ✅ Réussi |
| IT-TASK-10 | tâche invisible ou inexistante → 404 identique (pas de fuite d’existence) | [tasks.test.ts:181](../backend/tests/integration/tasks.test.ts#L181) | ✅ Réussi |
| IT-TASK-11 | le responsable change le statut ; updatedAt est mis à jour | [tasks.test.ts:195](../backend/tests/integration/tasks.test.ts#L195) | ✅ Réussi |
| IT-TASK-12 | un simple membre → 403 ; un ADMIN → 200 ; un étranger → 404 | [tasks.test.ts:211](../backend/tests/integration/tasks.test.ts#L211) | ✅ Réussi |
| IT-TASK-13 | corps vide → 400 ; description "" et dueDate null effacent les valeurs | [tasks.test.ts:234](../backend/tests/integration/tasks.test.ts#L234) | ✅ Réussi |
| IT-TASK-14 | réassigner à un non-membre → 400 ; déplacer vers un projet étranger → 403 | [tasks.test.ts:248](../backend/tests/integration/tasks.test.ts#L248) | ✅ Réussi |
| IT-TASK-15 | le créateur supprime (204), la tâche n’existe plus (404) | [tasks.test.ts:265](../backend/tests/integration/tasks.test.ts#L265) | ✅ Réussi |
| IT-TASK-16 | le responsable ne peut pas supprimer (403), l’ADMIN si (204), un étranger reçoit 404 | [tasks.test.ts:274](../backend/tests/integration/tasks.test.ts#L274) | ✅ Réussi |
| IT-TASK-17 | ne renvoie que les tâches visibles, triées par défaut par dernière modification | [tasks.test.ts:294](../backend/tests/integration/tasks.test.ts#L294) | ✅ Réussi |
| IT-TASK-18 | filtres combinés en ET (statut + priorité + projet + recherche) | [tasks.test.ts:306](../backend/tests/integration/tasks.test.ts#L306) | ✅ Réussi |
| IT-TASK-19 | recherche insensible à la casse ; aucun résultat → liste vide | [tasks.test.ts:342](../backend/tests/integration/tasks.test.ts#L342) | ✅ Réussi |
| IT-TASK-20 | assigneeId=me / none / id | [tasks.test.ts:353](../backend/tests/integration/tasks.test.ts#L353) | ✅ Réussi |
| IT-TASK-21 | overdue=true / false et indicateurs isOverdue / isDueSoon | [tasks.test.ts:367](../backend/tests/integration/tasks.test.ts#L367) | ✅ Réussi |
| IT-TASK-22 | bornes d’échéance incluses ; dueFrom &gt; dueTo → 400 | [tasks.test.ts:389](../backend/tests/integration/tasks.test.ts#L389) | ✅ Réussi |
| IT-TASK-23 | tri par priorité et par échéance (sans échéance en dernier) | [tasks.test.ts:408](../backend/tests/integration/tasks.test.ts#L408) | ✅ Réussi |
| IT-TASK-24 | pagination : total constant, pages sans doublon | [tasks.test.ts:432](../backend/tests/integration/tasks.test.ts#L432) | ✅ Réussi |
| IT-TASK-25 | un filtre sur un projet inaccessible renvoie une liste vide | [tasks.test.ts:446](../backend/tests/integration/tasks.test.ts#L446) | ✅ Réussi |
| IT-TASK-26 | paramètres invalides → 400 (statut, tri, pageSize, overdue) | [tasks.test.ts:456](../backend/tests/integration/tasks.test.ts#L456) | ✅ Réussi |
| IT-TASK-27 | canEdit / canDelete reflètent les droits de l’utilisateur connecté | [tasks.test.ts:474](../backend/tests/integration/tasks.test.ts#L474) | ✅ Réussi |
| IT-TASK-28 | les droits sont aussi renvoyés par POST, GET /:id, PATCH et le tableau de bord | [tasks.test.ts:503](../backend/tests/integration/tasks.test.ts#L503) | ✅ Réussi |
| IT-TASK-29 | rechercher « % » ou « _ » ne renvoie que les titres qui les contiennent (AN-06) | [tasks.test.ts:522](../backend/tests/integration/tasks.test.ts#L522) | ✅ Réussi |
| IT-TASK-30 | assigner un membre pendant son retrait ne laisse jamais un non-membre responsable (AN-07) | [tasks.test.ts:535](../backend/tests/integration/tasks.test.ts#L535) | ✅ Réussi |

### users.test.ts : IT-USER : modification du profil (PATCH /api/users/me) · IT-USER : recherche (GET /api/users?search=)

Fichier : [backend/tests/integration/users.test.ts](../backend/tests/integration/users.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| IT-USER-01 | les routes /api/users exigent une session (401) | [users.test.ts:33](../backend/tests/integration/users.test.ts#L33) | ✅ Réussi |
| IT-USER-02 | modifie le nom et l’e-mail (normalisé) sans toucher au mot de passe | [users.test.ts:38](../backend/tests/integration/users.test.ts#L38) | ✅ Réussi |
| IT-USER-03 | un champ absent n’est pas modifié | [users.test.ts:55](../backend/tests/integration/users.test.ts#L55) | ✅ Réussi |
| IT-USER-04 | e-mail d’un autre compte → 409 ; son propre e-mail → 200 | [users.test.ts:63](../backend/tests/integration/users.test.ts#L63) | ✅ Réussi |
| IT-USER-05 | deux comptes prennent le même e-mail en même temps → un 200 et un 409 | [users.test.ts:75](../backend/tests/integration/users.test.ts#L75) | ✅ Réussi |
| IT-USER-06 | change le mot de passe ; seul le nouveau permet de se connecter | [users.test.ts:86](../backend/tests/integration/users.test.ts#L86) | ✅ Réussi |
| IT-USER-07 | mot de passe actuel incorrect → 401 rattaché au champ, rien n’est modifié | [users.test.ts:102](../backend/tests/integration/users.test.ts#L102) | ✅ Réussi |
| IT-USER-08 | … → 400 _(paramétré)_ | [users.test.ts:122](../backend/tests/integration/users.test.ts#L122) | ✅ Réussi (7 variantes) |
| IT-USER-09 | cherche dans le nom et l’e-mail sans tenir compte de la casse, trié par nom | [users.test.ts:146](../backend/tests/integration/users.test.ts#L146) | ✅ Réussi |
| IT-USER-10 | renvoie 10 utilisateurs au maximum | [users.test.ts:159](../backend/tests/integration/users.test.ts#L159) | ✅ Réussi |
| IT-USER-11 | moins de 2 caractères, absent ou octet nul → 400 | [users.test.ts:166](../backend/tests/integration/users.test.ts#L166) | ✅ Réussi |
| IT-USER-12 | % _ et \ sont cherchés tels quels, pas comme des jokers | [users.test.ts:176](../backend/tests/integration/users.test.ts#L176) | ✅ Réussi |
| IT-USER-13 | aucun résultat → liste vide | [users.test.ts:189](../backend/tests/integration/users.test.ts#L189) | ✅ Réussi |

## 5. Tests de sécurité

### access.test.ts : SEC : accès aux données d’autrui (IDOR) · SEC : droits dans un projet · SEC : champs réservés au serveur (mass assignment)

Fichier : [backend/tests/security/access.test.ts](../backend/tests/security/access.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| SEC-11 | lecture : un étranger ne voit ni tâche, ni projet, ni membre | [access.test.ts:19](../backend/tests/security/access.test.ts#L19) | ✅ Réussi |
| SEC-12 | écriture : un étranger ne modifie ni ne supprime rien | [access.test.ts:56](../backend/tests/security/access.test.ts#L56) | ✅ Réussi |
| SEC-13 | élévation de privilège : un MEMBER ne peut faire aucune action d’ADMIN | [access.test.ts:82](../backend/tests/security/access.test.ts#L82) | ✅ Réussi |
| SEC-14 | un membre retiré perd tout accès immédiatement, avec la même session | [access.test.ts:106](../backend/tests/security/access.test.ts#L106) | ✅ Réussi |
| SEC-15 | un ADMIN rétrogradé perd ses droits immédiatement, avec la même session | [access.test.ts:140](../backend/tests/security/access.test.ts#L140) | ✅ Réussi |
| SEC-16 | id, passwordHash, creatorId, rôle… ne peuvent pas être imposés par le client | [access.test.ts:160](../backend/tests/security/access.test.ts#L160) | ✅ Réussi |

### auth.test.ts : SEC : stockage du mot de passe · SEC : jeton de session · SEC : attaques sur la connexion

Fichier : [backend/tests/security/auth.test.ts](../backend/tests/security/auth.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| SEC-01 | le mot de passe est stocké hashé avec bcrypt, au coût prévu et avec un sel par compte | [auth.test.ts:41](../backend/tests/security/auth.test.ts#L41) | ✅ Réussi |
| SEC-02 | ni le hash ni le mot de passe n’apparaissent dans une réponse | [auth.test.ts:62](../backend/tests/security/auth.test.ts#L62) | ✅ Réussi |
| SEC-03 | un jeton falsifié est refusé (signature, contenu, algorithme) | [auth.test.ts:114](../backend/tests/security/auth.test.ts#L114) | ✅ Réussi |
| SEC-04 | un jeton expiré est refusé, même d’une seconde | [auth.test.ts:149](../backend/tests/security/auth.test.ts#L149) | ✅ Réussi |
| SEC-05 | la session d’un utilisateur supprimé est refusée partout | [auth.test.ts:158](../backend/tests/security/auth.test.ts#L158) | ✅ Réussi |
| SEC-06 | cookie HttpOnly, SameSite=Strict, et Secure en production | [auth.test.ts:170](../backend/tests/security/auth.test.ts#L170) | ✅ Réussi |
| SEC-07 | toutes les routes privées répondent 401 sans session, sans rien modifier | [auth.test.ts:191](../backend/tests/security/auth.test.ts#L191) | ✅ Réussi |
| SEC-08 | force brute : 429 dès la 6e tentative, même avec le bon mot de passe | [auth.test.ts:211](../backend/tests/security/auth.test.ts#L211) | ✅ Réussi |
| SEC-09 | force brute en parallèle, avec variantes de casse : 5 mots de passe testés au plus | [auth.test.ts:228](../backend/tests/security/auth.test.ts#L228) | ✅ Réussi |
| SEC-10 | énumération de comptes : e-mail connu ou inconnu, réponses identiques | [auth.test.ts:244](../backend/tests/security/auth.test.ts#L244) | ✅ Réussi |
| SEC-29 | aucun mot de passe accepté n’est tronqué par bcrypt (72 octets) | [auth.test.ts:262](../backend/tests/security/auth.test.ts#L262) | ✅ Réussi |

### http.test.ts : SEC : en-têtes HTTP · SEC : robustesse

Fichier : [backend/tests/security/http.test.ts](../backend/tests/security/http.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| SEC-24 | en-têtes helmet présents sur toutes les réponses, erreurs comprises ; pas de X-Powered-By | [http.test.ts:25](../backend/tests/security/http.test.ts#L25) | ✅ Réussi |
| SEC-25 | CORS : seul le front est autorisé, y compris pour les requêtes préliminaires | [http.test.ts:49](../backend/tests/security/http.test.ts#L49) | ✅ Réussi |
| SEC-26 | CSRF : un formulaire HTML d’un autre site ne peut rien créer, même avec le cookie | [http.test.ts:72](../backend/tests/security/http.test.ts#L72) | ✅ Réussi |
| SEC-27 | corps limité à 100 ko, même compressé ou sans session | [http.test.ts:93](../backend/tests/security/http.test.ts#L93) | ✅ Réussi |
| SEC-28 | une erreur interne répond 500 sans aucun détail technique | [http.test.ts:130](../backend/tests/security/http.test.ts#L130) | ✅ Réussi |

### injection.test.ts : SEC : injection SQL · SEC : XSS stocké · SEC : requêtes mal formées

Fichier : [backend/tests/security/injection.test.ts](../backend/tests/security/injection.test.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| SEC-17 | connexion : aucune injection dans l’e-mail ou le mot de passe n’ouvre de session | [injection.test.ts:33](../backend/tests/security/injection.test.ts#L33) | ✅ Réussi |
| SEC-18 | recherches et identifiants : le texte injecté est cherché tel quel | [injection.test.ts:52](../backend/tests/security/injection.test.ts#L52) | ✅ Réussi |
| SEC-19 | l’API renvoie le contenu tel quel, en JSON que le navigateur n’interprète pas | [injection.test.ts:94](../backend/tests/security/injection.test.ts#L94) | ✅ Réussi |
| SEC-20 | le front n’insère jamais de HTML brut (React échappe tout le reste) | [injection.test.ts:121](../backend/tests/security/injection.test.ts#L121) | ✅ Réussi |
| SEC-21 | un octet nul dans l’URL, la query ou le corps → 400, jamais 500 | [injection.test.ts:136](../backend/tests/security/injection.test.ts#L136) | ✅ Réussi |
| SEC-22 | le contrôle ne bloque pas les textes légitimes et résiste à une imbrication extrême | [injection.test.ts:176](../backend/tests/security/injection.test.ts#L176) | ✅ Réussi |
| SEC-23 | une URL mal encodée → 400, jamais 500 | [injection.test.ts:201](../backend/tests/security/injection.test.ts#L201) | ✅ Réussi |

## 6. Tests end-to-end

Étapes détaillées, données et captures de chaque scénario : [fiche E2E](fiches-de-tests/e2e.md).

### parcours.spec.ts : Comptes et profil · Projets, membres et attribution · Tableau de bord

Fichier : [e2e/parcours.spec.ts](../e2e/parcours.spec.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| E2E-15 | inscription, déconnexion, puis pages privées inaccessibles | [parcours.spec.ts:44](../e2e/parcours.spec.ts#L44) | desktop ✅ · mobile ✅ |
| E2E-16 | un mauvais mot de passe affiche un message sans ouvrir de session | [parcours.spec.ts:66](../e2e/parcours.spec.ts#L66) | desktop ✅ · mobile ✅ |
| E2E-17 | modifier son nom depuis le profil | [parcours.spec.ts:92](../e2e/parcours.spec.ts#L92) | desktop ✅ · mobile ✅ |
| E2E-18 | créer un projet, ajouter un membre, qui le voit dans sa liste | [parcours.spec.ts:107](../e2e/parcours.spec.ts#L107) | desktop ✅ · mobile ✅ |
| E2E-19 | attribuer une tâche à un membre, qui la voit avec le filtre « Moi » (AN-05) | [parcours.spec.ts:126](../e2e/parcours.spec.ts#L126) | desktop ✅ · mobile ✅ |
| E2E-20 | un simple membre ne voit pas « Modifier » ni « Supprimer » sur la tâche d’un autre (AN-10) | [parcours.spec.ts:165](../e2e/parcours.spec.ts#L165) | desktop ✅ · mobile ✅ |
| E2E-21 | compteurs et retards exacts, et un compteur ouvre la liste filtrée | [parcours.spec.ts:196](../e2e/parcours.spec.ts#L196) | desktop ✅ · mobile ✅ |

### smoke.spec.ts : Smoke - application démarrée

Fichier : [e2e/smoke.spec.ts](../e2e/smoke.spec.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| E2E-00a | un visiteur non connecté arrive sur la page de connexion et l'API répond | [smoke.spec.ts:16](../e2e/smoke.spec.ts#L16) | desktop ✅ · mobile ✅ |
| E2E-00b | une route inconnue affiche la page 404 avec un lien de retour | [smoke.spec.ts:38](../e2e/smoke.spec.ts#L38) | desktop ✅ · mobile ✅ |
| E2E-00c | le menu de navigation est utilisable sur mobile | [smoke.spec.ts:49](../e2e/smoke.spec.ts#L49) | desktop ⏭ · mobile ✅ |

### tasks.spec.ts : Tâches - consultation · Tâches - création, modification, suppression · Tâches - recherche, filtres, tri, pagination · Tâches - mobile

Fichier : [e2e/tasks.spec.ts](../e2e/tasks.spec.ts)

| ID | Cas testé et résultat attendu | Emplacement | Statut |
| --- | --- | --- | --- |
| E2E-01 | la liste affiche les tâches visibles avec leurs informations | [tasks.spec.ts:28](../e2e/tasks.spec.ts#L28) | desktop ✅ · mobile ✅ |
| E2E-02 | un utilisateur ne voit que les tâches auxquelles il a accès | [tasks.spec.ts:53](../e2e/tasks.spec.ts#L53) | desktop ✅ · mobile ✅ |
| E2E-03 | créer une tâche depuis le formulaire | [tasks.spec.ts:66](../e2e/tasks.spec.ts#L66) | desktop ✅ · mobile ✅ |
| E2E-04 | le formulaire signale un titre manquant sans fermer la fenêtre | [tasks.spec.ts:88](../e2e/tasks.spec.ts#L88) | desktop ✅ · mobile ✅ |
| E2E-05 | modifier le titre et la priorité d’une tâche | [tasks.spec.ts:110](../e2e/tasks.spec.ts#L110) | desktop ✅ · mobile ✅ |
| E2E-06 | changer le statut directement depuis la liste | [tasks.spec.ts:129](../e2e/tasks.spec.ts#L129) | desktop ✅ · mobile ✅ |
| E2E-07 | supprimer une tâche après confirmation (et annuler) | [tasks.spec.ts:148](../e2e/tasks.spec.ts#L148) | desktop ✅ · mobile ✅ |
| E2E-08 | la recherche par titre filtre la liste et met à jour l’URL | [tasks.spec.ts:178](../e2e/tasks.spec.ts#L178) | desktop ✅ · mobile ✅ |
| E2E-09 | les filtres sont conservés dans l’URL après rechargement | [tasks.spec.ts:190](../e2e/tasks.spec.ts#L190) | desktop ✅ · mobile ✅ |
| E2E-10 | le filtre « en retard » n’affiche que les tâches en retard | [tasks.spec.ts:219](../e2e/tasks.spec.ts#L219) | desktop ✅ · mobile ✅ |
| E2E-11 | message quand aucun résultat, puis réinitialisation des filtres | [tasks.spec.ts:232](../e2e/tasks.spec.ts#L232) | desktop ✅ · mobile ✅ |
| E2E-12 | un lien avec filtres et tri ouvre la liste déjà filtrée et triée | [tasks.spec.ts:251](../e2e/tasks.spec.ts#L251) | desktop ✅ · mobile ✅ |
| E2E-13 | pagination au-delà de 20 tâches | [tasks.spec.ts:264](../e2e/tasks.spec.ts#L264) | desktop ✅ · mobile ✅ |
| E2E-14 | sur mobile, les filtres avancés sont repliés derrière « Filtres » | [tasks.spec.ts:287](../e2e/tasks.spec.ts#L287) | desktop ⏭ · mobile ✅ |

## 7. Tests de performance

Repris de [perf/RESULTATS.md](../perf/RESULTATS.md) (exécution du 30 décembre 2026 à 14:12), qui détaille aussi les temps de réponse et l'analyse.

| ID | Objectif | Charge | Seuils (résultat attendu) | Résultat obtenu | Statut |
| --- | --- | --- | --- | --- | --- |
| PERF-01 | **Liste des tâches** : GET /tasks reste rapide avec 50 utilisateurs simultanés | 50 VU sans pause, 30 s | vérifications réussies = 100 %<br>p95 < 300 ms<br>requêtes en erreur = 0 % | vérifications réussies = 100 %<br>p95 = 100 ms<br>requêtes en erreur = 0 %<br>17 987 requêtes, 598,3 req/s | ✅ Conforme |
| PERF-02 | **Filtres combinés** : GET /tasks avec 3 filtres combinés sur 10 000 tâches visibles | 20 VU sans pause, 30 s | vérifications réussies = 100 %<br>p95 < 500 ms<br>requêtes en erreur = 0 % | vérifications réussies = 100 %<br>p95 = 34 ms<br>requêtes en erreur = 0 %<br>25 935 requêtes, 863,9 req/s | ✅ Conforme |
| PERF-03 | **Tableau de bord sous charge** : GET /dashboard pour des utilisateurs ordinaires (3 projets, environ 1 500 tâches visibles) | 30 VU sans pause, 30 s | vérifications réussies = 100 %<br>p95 < 300 ms<br>requêtes en erreur = 0 % | vérifications réussies = 100 %<br>p95 = 100 ms<br>requêtes en erreur = 0 %<br>11 432 requêtes, 380,3 req/s | ✅ Conforme |
| PERF-04 | **Création de tâches** : POST /tasks à 20 requêtes par seconde, sans aucune erreur | 20 req/s imposées, 30 s | vérifications réussies = 100 %<br>envois manqués = 0<br>p95 < 500 ms<br>requêtes en erreur = 0 % | vérifications réussies = 100 %<br>envois manqués = 0<br>p95 = 33 ms<br>requêtes en erreur = 0 %<br>600 requêtes, 20 req/s | ✅ Conforme |
| PERF-05 | **Connexion** : POST /auth/login (bcrypt) : temps de réponse et débit maximal | 10 VU sans pause, 30 s | vérifications réussies = 100 %<br>p95 < 1000 ms<br>requêtes en erreur = 0 % | vérifications réussies = 100 %<br>p95 = 749 ms<br>requêtes en erreur = 0 %<br>430 requêtes, 14,1 req/s<br>débit maximal : 14.1 connexions par seconde | ✅ Conforme |
| PERF-06 | **Montée en charge** : De 0 à 200 utilisateurs qui naviguent : trouver le point de rupture | 0 → 200 VU par paliers (25, 50, 100, 150, 200), pause d’environ 1 s, 2 min 30 | vérifications réussies > 99 %<br>p95 [palier:25] < 500 ms<br>p95 [palier:50] < 500 ms<br>p95 [palier:100] < 500 ms<br>p95 [palier:150] < 500 ms<br>p95 [palier:200] < 500 ms<br>requêtes en erreur < 1 % | vérifications réussies = 100 %<br>p95 [palier:25] = 37 ms<br>p95 [palier:50] = 26 ms<br>p95 [palier:100] = 20 ms<br>p95 [palier:150] = 16 ms<br>p95 [palier:200] = 16 ms<br>requêtes en erreur = 0 %<br>14 660 requêtes, 96,8 req/s<br>point de rupture non atteint à 200 VU (p95 par palier : 25 VU : 37 ms à 24 req/s ; 50 VU : 26 ms à 49 req/s ; 100 VU : 20 ms à 98 req/s ; 150 VU : 16 ms à 149 req/s ; 200 VU : 16 ms à 199 req/s) | ✅ Conforme |
| PERF-07 | **Endurance** : Aucune dégradation des temps de réponse dans la durée (90 % lectures, 10 % écritures) | 30 VU, pause d’environ 1 s, 5 min | vérifications réussies = 100 %<br>p95 [tiers:1] < 300 ms<br>p95 [tiers:3] < 300 ms<br>requêtes en erreur = 0 %<br>dernier tiers contre premier tiers : écart de p95 ≤ +50 % (ou +50 ms) | vérifications réussies = 100 %<br>p95 [tiers:1] = 36 ms<br>p95 [tiers:3] = 34 ms<br>requêtes en erreur = 0 %<br>36 → 34 ms<br>9 661 requêtes, 32,1 req/s | ✅ Conforme |
| PERF-08 | **Recherche par mot** : GET /tasks?q=… sur 10 000 tâches visibles (mot fréquent, rare ou absent) | 20 VU sans pause, 30 s | vérifications réussies = 100 %<br>p95 < 500 ms<br>requêtes en erreur = 0 % | vérifications réussies = 100 %<br>p95 = 69 ms<br>requêtes en erreur = 0 %<br>11 558 requêtes, 384,8 req/s | ✅ Conforme |
| PERF-09 | **Pagination profonde** : La page 100 de GET /tasks n’est pas nettement plus lente que la page 1 | 10 VU sans pause, 30 s | vérifications réussies = 100 %<br>p95 [page:1] < 500 ms<br>p95 [page:100] < 500 ms<br>requêtes en erreur = 0 %<br>page 100 contre page 1 : écart de p95 ≤ +50 % (ou +50 ms) | vérifications réussies = 100 %<br>p95 [page:1] = 28 ms<br>p95 [page:100] = 30 ms<br>requêtes en erreur = 0 %<br>28 → 30 ms<br>12 700 requêtes, 422,8 req/s | ✅ Conforme |
| PERF-10 | **Projets** : GET /projects et GET /projects/:id (compteurs de tâches et membres) | 30 VU sans pause, 30 s | vérifications réussies = 100 %<br>p95 [route:detail] < 300 ms<br>p95 [route:liste] < 300 ms<br>requêtes en erreur = 0 % | vérifications réussies = 100 %<br>p95 [route:detail] = 19 ms<br>p95 [route:liste] = 18 ms<br>requêtes en erreur = 0 %<br>61 788 requêtes, 2 058,4 req/s | ✅ Conforme |
| PERF-11 | **Parcours utilisateur complet** : Connexion, tableau de bord, projets, création, modification et suppression de tâche | 30 VU arrivés en 10 s, pause d’environ 1 s entre les pages, 1 min | vérifications réussies = 100 %<br>p95 [etape:connexion] < 1000 ms<br>p95 [etape:ecriture] < 500 ms<br>p95 [etape:navigation] < 500 ms<br>requêtes en erreur = 0 % | vérifications réussies = 100 %<br>p95 [etape:connexion] = 148 ms<br>p95 [etape:ecriture] = 94 ms<br>p95 [etape:navigation] = 92 ms<br>requêtes en erreur = 0 %<br>3 447 requêtes, 46 req/s | ✅ Conforme |
| PERF-12 | **Tableau de bord, cas le plus lourd** : GET /dashboard pour un utilisateur qui voit 10 000 tâches (20 projets) | 10 VU sans pause, 30 s | vérifications réussies = 100 %<br>p95 < 300 ms<br>requêtes en erreur = 0 % | vérifications réussies = 100 %<br>p95 = 160 ms<br>requêtes en erreur = 0 %<br>2 399 requêtes, 79,6 req/s<br>551 tâches en retard et 245 à échéance proche dans chaque réponse, soit 465 Ko | ✅ Conforme |
