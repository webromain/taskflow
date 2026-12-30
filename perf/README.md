# Tests de performance

12 scénarios [k6](https://k6.io) lancés contre l'API locale, sur une base dédiée de 10 500 tâches. Derniers résultats : [RESULTATS.md](RESULTATS.md).

## Lancer les tests

Prérequis : `.env` rempli, PostgreSQL démarré (`docker compose up -d db`), `npm ci` et `npm run prisma:generate -w backend` déjà faits. k6 n'a pas besoin d'être installé : sans k6 local, l'image Docker `grafana/k6:2.4.0` est utilisée (environ 70 Mo).

```bash
npm run test:perf                               # les 12 scénarios, environ 14 min
npm run test:perf -- --rapide                   # durées réduites, environ 2 min (résultats indicatifs)
npm run test:perf -- --scenario PERF-03         # un seul scénario (option répétable)
npm run test:perf -- --resultats                # exécution complète + mise à jour de RESULTATS.md
```

Le lanceur (`lancer.ts`) fait tout :

1. il crée et migre la base dédiée, la **vide**, puis insère le jeu de données ;
2. il démarre l'API sur le port 4105 avec cette base ;
3. il lance les scénarios l'un après l'autre ;
4. il écrit les résultats dans `perf/results/` (ignoré par Git) : `resume.md`, un JSON par scénario et `api.log` ;
5. il arrête l'API et k6, même en cas d'échec ou de Ctrl+C.

Code de sortie : `0` si tous les seuils sont respectés, `1` si un seuil est dépassé ou en cas d'erreur, `130` si l'exécution est interrompue.

| Variable (facultative) | Rôle                                           | Défaut                                                                       |
| ---------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------- |
| `DATABASE_URL_PERF`    | base à utiliser ; son nom doit contenir `perf` | celle de `DATABASE_URL`, suffixée par `_perf` (`taskflow` → `taskflow_perf`) |
| `PERF_PORT`            | port de l'API testée                           | `4105`                                                                       |
| `PERF_K6=docker`       | force l'image Docker même si k6 est installé   | k6 local s'il existe                                                         |

La base de développement n'est jamais touchée, et une base dont le nom ne contient pas `perf` est refusée.

## Scénarios

| ID      | Ce qui est mesuré                                    | Charge            | Seuil sur le p95                                                  |
| ------- | ---------------------------------------------------- | ----------------- | ----------------------------------------------------------------- |
| PERF-01 | `GET /tasks`                                         | 50 VU             | < 300 ms                                                          |
| PERF-02 | `GET /tasks` avec 3 filtres, 10 000 tâches visibles  | 20 VU             | < 500 ms                                                          |
| PERF-03 | `GET /dashboard`, utilisateurs ordinaires            | 30 VU             | < 300 ms                                                          |
| PERF-04 | `POST /tasks`                                        | 20 req/s imposées | < 500 ms, débit tenu                                              |
| PERF-05 | `POST /auth/login` (bcrypt)                          | 10 VU             | < 1 000 ms                                                        |
| PERF-06 | navigation, recherche du point de rupture            | 0 → 200 VU \*     | < 500 ms à chaque palier, moins de 1 % d'erreurs                  |
| PERF-07 | endurance, 90 % lectures et 10 % écritures           | 30 VU \*, 5 min   | < 300 ms, pas de dégradation entre le premier et le dernier tiers |
| PERF-08 | recherche `q`, 10 000 tâches visibles                | 20 VU             | < 500 ms                                                          |
| PERF-09 | page 1 contre page 100                               | 10 VU             | < 500 ms, page 100 pas nettement plus lente                       |
| PERF-10 | `GET /projects` et `GET /projects/:id`               | 30 VU             | < 300 ms                                                          |
| PERF-11 | parcours complet, de la connexion à la déconnexion   | 30 VU \*          | connexion < 1 000 ms, reste < 500 ms                              |
| PERF-12 | `GET /dashboard`, utilisateur qui voit 10 000 tâches | 10 VU             | < 300 ms                                                          |

VU = utilisateur virtuel. \* : avec une pause d'environ 1 s entre deux actions, comme un vrai utilisateur. Les autres scénarios enchaînent les requêtes **sans pause** : 50 VU y représentent donc bien plus que 50 personnes.

Les seuils de PERF-01, 02, 03 et 12, ainsi que le « 0 % d'erreur » de PERF-04, viennent du plan (PLAN.md §7). Les autres ont été choisis pour ce projet.

Sauf pour PERF-06, un scénario exige aussi 0 % de requêtes en erreur et 100 % de vérifications réussies.

## Des réponses justes, pas seulement rapides

`donnees.ts` génère toujours les mêmes données (graine fixe, seules les dates suivent le jour d'exécution) et calcule les résultats attendus **sans passer par l'API** : totaux de chaque utilisateur, de chaque filtre et de chaque recherche, compteurs de chaque projet, nombre de retards. Les scénarios comparent chaque réponse à ces valeurs.

| Comptes    | Rôle                                                                        |
| ---------- | --------------------------------------------------------------------------- |
| 1 chef     | membre des 20 projets, voit 10 000 tâches                                   |
| 50 membres | 3 projets chacun, environ 1 500 tâches visibles, lecture seule              |
| 30 auteurs | seuls à écrire, dans un projet « bac à sable » que les autres ne voient pas |

Les écritures ne faussent donc pas les totaux vérifiés par les autres scénarios.

## Limites de la mesure

- Garder l'ordinateur allumé, capot ouvert et si possible sur secteur : une mise en veille fausse tout. Le lanceur la détecte et abandonne l'exécution.
- k6, l'API et PostgreSQL tournent sur la même machine et se partagent le processeur : les temps varient avec ce qui tourne à côté. La charge de la machine au départ est notée dans les résultats.
- Pas de latence réseau réelle : ces temps ne sont pas ceux d'un utilisateur distant.
- L'API est lancée comme en développement (un seul processus Node.js, code exécuté par `tsx`).
- Le chargement du front (Lighthouse) n'est pas mesuré.

## Organisation

```
lancer.ts      lanceur (npm run test:perf)
donnees.ts     jeu de données et résultats attendus
rapport.ts     mise en forme des résultats
lib/commun.js  outils communs aux scénarios k6
scenarios/     un fichier par scénario
```

Pour ajouter un scénario : créer `scenarios/PERF-13-….js` sur le modèle d'un autre, il sera lancé automatiquement.
