# TaskFlow

Application web de gestion et de suivi des tâches (projet M1 DEV1, tests logiciels).

- **Front** : React 19 + TypeScript (Vite, React Router, TanStack Query, Tailwind CSS)
- **Back** : Node.js + TypeScript (Express 5, Prisma, PostgreSQL)
- **Tests** : Vitest, Supertest, Playwright, k6

Dépôt : https://github.com/webromain/taskflow

## Fonctionnalités

- Comptes : inscription, connexion (session par cookie httpOnly), profil, déconnexion
- Tâches : création, modification, changement de statut, suppression avec confirmation ; tâches personnelles ou de projet, **attribuées à un membre**
- Recherche et filtres combinés (statut, priorité, projet, responsable, échéances, en retard), tri, pagination ; filtres gardés dans l'URL
- Projets : création, membres ajoutés par e-mail, rôles administrateur / membre
- Tableau de bord : compteurs par statut, tâches en retard et à échéance proche
- Affichage adapté au mobile, messages d'erreur sur chaque page

## Documentation

| Document | Contenu |
| --- | --- |
| [docs/cahier-de-tests.md](docs/cahier-de-tests.md) | Cahier de tests : les 482 cas (unitaires, intégration, sécurité, E2E, performance) avec leur statut |
| [docs/fiches-de-tests/](docs/fiches-de-tests/README.md) | Preuves d'exécution : résultats, couverture, scénarios E2E détaillés, captures |
| [docs/rapport-qualite.md](docs/rapport-qualite.md) | Rapport de synthèse qualité : stratégie, résultats, anomalies, risques résiduels |
| [perf/RESULTATS.md](perf/RESULTATS.md) | Résultats et analyse des tests de performance |
| [docs/architecture.md](docs/architecture.md) | Architecture, modèle de données, règles d'accès, sécurité |
| [docs/api.md](docs/api.md) et Swagger (`/api/docs`) | Routes de l'API |
| [PLAN.md](PLAN.md), [docs/REPARTITION.md](docs/REPARTITION.md) | Plan d'implémentation et répartition du travail |

## Prérequis

- Docker Desktop
- Node.js ≥ 22 (uniquement pour lancer les tests et les outils depuis la machine hôte)

## Lancer l'application

```bash
cp .env.example .env      # une seule fois, puis changer les mots de passe / secrets
docker compose up --build
```

| Service    | URL                                                  |
| ---------- | ---------------------------------------------------- |
| Front      | http://localhost:5173                                |
| API        | http://localhost:4000/api/health                     |
| Swagger    | http://localhost:4000/api/docs                       |
| PostgreSQL | localhost:5433 (bases `taskflow` et `taskflow_test`) |

Le code de `backend/src`, `frontend/src` et `shared/src` est monté dans les conteneurs : les modifications sont rechargées à chaud.
Arrêt : `docker compose down` (ajouter `-v` pour supprimer aussi les données).

## Lancer les tests

```bash
npm ci                                  # dépendances sur la machine hôte
npm run prisma:generate -w backend
npm run test:unit                       # unitaires back + front
npm run test:integration                # intégration (base taskflow_test, nécessite le conteneur db)
npm run test:security                   # sécurité (base taskflow_test, nécessite le conteneur db)
npx playwright install chromium         # une seule fois
npm run test:e2e                        # end-to-end (nécessite docker compose up)
npm run test:perf                       # performance avec k6 (base dédiée, nécessite Docker et le conteneur db)
npm run docs:tests                      # régénère le cahier de tests à partir des derniers rapports
```

| Catégorie | Cas | Dernier résultat |
| --- | --- | --- |
| Unitaires | 280 cas, 364 exécutions | ✅ toutes réussies |
| Intégration | 137 cas, 152 exécutions | ✅ toutes réussies |
| Sécurité | 29 | ✅ tous réussis |
| End-to-end | 24 scénarios, sur ordinateur et mobile | ✅ 46 réussis, 2 réservés au mobile |
| Performance | 12 scénarios k6 | ✅ 12 conformes |

Couverture des lignes : 99,6 % (backend, unitaires + intégration : `npm run test:coverage:complete -w backend`), 93,8 % (frontend). Le détail de chaque cas est dans le [cahier de tests](docs/cahier-de-tests.md), et la production des rapports dans les [fiches de tests](docs/fiches-de-tests/README.md).

⚠️ `npm run test:e2e` recharge d'abord les données de démo (`e2e/global-setup.ts`) : la base de l'application lancée par docker compose est remise à zéro.

Autres commandes : `npm run lint`, `npm run typecheck`, `npm run test:coverage -w backend`, `npm run test:coverage -w frontend`, `npx playwright show-report`.

## Base de données

```bash
npm run db:migrate -w backend -- --name <nom>   # créer une migration après modification de schema.prisma
npm run db:studio -w backend                    # explorer les données
```

### Données de démonstration

```bash
docker compose exec backend npx tsx prisma/seed.ts
```

Vide la base de dev puis crée 4 comptes, 3 projets et 19 tâches. Les échéances sont calculées par rapport au jour d'exécution, il y a donc toujours des tâches en retard et à échéance proche.

| Compte | Mot de passe |
| --- | --- |
| `alice@taskflow.dev` (admin de 2 projets, le plus de données) | `Demo1234` |
| `bob@taskflow.dev`, `chloe@taskflow.dev`, `david@taskflow.dev` | `Demo1234` |

## Structure

```
shared/     constantes et schémas zod partagés front/back (+ tests unitaires)
backend/    API Express (src/, prisma/, tests/unit, tests/integration, tests/security)
frontend/   application React (src/, tests/unit)
e2e/        tests Playwright
perf/       tests de performance k6 et leurs résultats
docs/       cahier et fiches de tests, rapport qualité, architecture, API
docker/     scripts d'initialisation PostgreSQL
```

## Sécurité de la configuration

Aucun secret n'est versionné : `.env` est ignoré par Git, seul `.env.example` (valeurs factices) est commité.
Les tests d'intégration refusent de s'exécuter si `DATABASE_URL_TEST` ne pointe pas vers une base dont le nom contient `test`.

## Limites connues

- Les images Docker sont des images de **développement** (serveurs en mode watch), pas de build de production pour l'instant.
- `npm audit` signale des vulnérabilités dans des dépendances de la CLI Prisma (`effect`, `deepmerge-ts`), outil de développement non exécuté par l'API. Voir le [rapport qualité](docs/rapport-qualite.md), risque RR-01.
- npm 10 peut planter (`Cannot read properties of null (reading 'edgesOut')`) en ajoutant des paquets dans un workspace : utiliser `npx npm@11 install <paquet> -w <workspace>`, puis `npm ci`.
