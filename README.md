# TaskFlow

Application web de gestion et de suivi des tâches (projet M1 DEV1, tests logiciels).

- **Front** : React 19 + TypeScript (Vite, React Router, TanStack Query, Tailwind CSS)
- **Back** : Node.js + TypeScript (Express 5, Prisma, PostgreSQL)
- **Tests** : Vitest, Supertest, Playwright, k6

Le plan d'implémentation détaillé est dans [PLAN.md](PLAN.md), l'architecture dans [docs/architecture.md](docs/architecture.md), les routes de l'API dans [docs/api.md](docs/api.md).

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
```

⚠️ `npm run test:e2e` recharge d'abord les données de démo (`e2e/global-setup.ts`) : la base de l'application lancée par docker compose est remise à zéro.

Autres commandes : `npm run lint`, `npm run typecheck`, `npm run test:coverage -w backend`, `npx playwright show-report`.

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
shared/     constantes et schémas zod partagés front/back
backend/    API Express (src/, prisma/, tests/unit, tests/integration)
frontend/   application React (src/, tests/unit)
e2e/        tests Playwright
docker/     scripts d'initialisation PostgreSQL
```

## Sécurité de la configuration

Aucun secret n'est versionné : `.env` est ignoré par Git, seul `.env.example` (valeurs factices) est commité.
Les tests d'intégration refusent de s'exécuter si `DATABASE_URL_TEST` ne pointe pas vers une base dont le nom contient `test`.

## Limites connues

- Les images Docker sont des images de **développement** (serveurs en mode watch), pas de build de production pour l'instant.
- `npm audit` signale des vulnérabilités dans des dépendances de la CLI Prisma (`effect`, `deepmerge-ts`), outil de développement non exécuté par l'API. Voir le [rapport qualité](docs/rapport-qualite.md), risque RR-01.
- npm 10 peut planter (`Cannot read properties of null (reading 'edgesOut')`) en ajoutant des paquets dans un workspace : utiliser `npx npm@11 install <paquet> -w <workspace>`, puis `npm ci`.
