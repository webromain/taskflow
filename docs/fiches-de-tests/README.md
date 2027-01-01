# Fiches de tests

Preuves d'exécution des tests : ce qui a été lancé, où, quand, avec quel résultat, et les captures.
Le détail de chaque cas (identifiant, résultat attendu, statut) est dans le [cahier de tests](../cahier-de-tests.md). L'analyse (anomalies, risques, couverture) est dans le [rapport qualité](../rapport-qualite.md).

| Fiche | Contenu |
| --- | --- |
| [resultats.md](resultats.md) | Chiffres de la dernière exécution par suite, couverture du code, liste des captures (**généré**) |
| [e2e.md](e2e.md) | Les 24 scénarios end-to-end : préconditions, données, étapes, résultat attendu, preuve |
| [verification-manuelle.md](verification-manuelle.md) | Affichage mobile et messages d'erreur de chaque page, vérifiés dans un navigateur |
| [../../perf/RESULTATS.md](../../perf/RESULTATS.md) | Tests de performance : conditions, mesures, analyse (**généré** par `npm run test:perf -- --resultats`) |

## Dernière exécution complète

| | |
| --- | --- |
| **Date** | 1er janvier 2027 |
| **Branche** | `feat/finitions` (tout `main` + les corrections AN-05 à AN-08 et AN-10) |
| **Machine** | Windows 11 Pro, Docker Desktop (PostgreSQL 16, Node.js 22 dans les conteneurs), Chromium 159 (Playwright 1.65) |
| **Résultat** | 364 tests unitaires, 152 d'intégration, 29 de sécurité et 46 exécutions E2E réussis ; aucun échec |
| **Intégration continue** | Chaque pull request et chaque push sur `main` relancent lint, typecheck, unitaires, intégration, sécurité et E2E ([historique des exécutions](https://github.com/webromain/taskflow/actions)) |

Les tests de performance n'ont pas été relancés pour cette branche : leurs mesures dépendent de la machine, et celles de [perf/RESULTATS.md](../../perf/RESULTATS.md) (30 décembre 2026) servent de référence. La seule modification qui touche les routes mesurées ajoute une requête groupée par liste de tâches (droits de l'utilisateur dans les projets affichés).

## Reproduire les rapports

Prérequis : `cp .env.example .env`, `npm ci`, `npm run prisma:generate -w backend`, puis `docker compose up -d --build --wait`.

```bash
mkdir -p rapports-tests
J="--reporter=default --reporter=json"
npm run test:unit -w shared -- $J --outputFile.json=../rapports-tests/shared.json
npm run test:unit -w backend -- $J --outputFile.json=../rapports-tests/backend-unit.json
npm run test:integration -w backend -- $J --outputFile.json=../rapports-tests/backend-integration.json
npm run test:security -w backend -- $J --outputFile.json=../rapports-tests/backend-security.json
npm run test:coverage:complete -w backend -- --coverage.reportsDirectory=../rapports-tests/couverture-backend
npm run test:coverage -w frontend -- $J --outputFile.json=../rapports-tests/frontend.json --coverage.reportsDirectory=../rapports-tests/couverture-frontend
npm run test:e2e                # écrit aussi rapports-tests/e2e.json
npm run docs:tests              # régénère le cahier, resultats.md et les captures E2E
```

- `rapports-tests/` (JSON bruts, couverture HTML) n'est pas versionné. Le rapport HTML de Playwright (traces et captures des échecs) s'ouvre avec `npx playwright show-report`.
- `test:coverage:complete` réunit tests unitaires et d'intégration : les services du backend ne sont exécutés que par l'intégration, la couverture des seuls tests unitaires serait trompeuse.
- Sous Windows, si une politique de sécurité bloque les binaires natifs de Vitest, lancer ces commandes dans les conteneurs (`docker compose run --rm frontend …`, `docker compose run --rm backend …`).
