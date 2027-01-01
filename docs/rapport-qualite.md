# Rapport de synthèse qualité

> Mesures du 1er janvier 2027, branche `feat/finitions` (tout `main` + corrections AN-05 à AN-08 et AN-10) ; performance : 30 décembre 2026.
> Chaque chiffre vient d'une exécution réelle ; les commandes sont en section 3. Détail de chaque cas : [cahier de tests](cahier-de-tests.md) ; preuves et captures : [fiches de tests](fiches-de-tests/README.md).

## 1. Synthèse

| Catégorie | Cas exécutés | Réussis | Échoués |
| --- | --- | --- | --- |
| Unitaires | 364 | 364 | 0 |
| Intégration | 152 | 152 | 0 |
| End-to-end | 46 | 46 | 0 |
| Sécurité | 29 | 29 | 0 |
| Performance | 12 | 12 | 0 |

Couverture des lignes : **99,59 %** côté backend (tests unitaires et d'intégration réunis), **93,78 %** côté frontend.

**Conclusion générale :** l'application est utilisable et ses règles d'accès sont solides. Aucune anomalie bloquante ni majeure n'est ouverte : l'attribution d'une tâche à un membre et les filtres par projet et par responsable (AN-05) sont livrés. Les tests ont permis de trouver et de corriger neuf anomalies avant la livraison ; une anomalie mineure reste ouverte (AN-09).

## 2. Stratégie de test

Le sujet demande au moins quatre catégories de 10 cas chacune. Nous en avons retenu cinq.

| Catégorie | Ce qu'elle vérifie | Outils | Base de données |
| --- | --- | --- | --- |
| Unitaires | Une règle, un schéma ou un écran isolé, surtout les limites | Vitest, React Testing Library | aucune (API simulée côté front) |
| Intégration | L'API complète : validation, droits, base, accès simultanés | Vitest, Supertest | PostgreSQL de test |
| End-to-end | Les parcours d'un utilisateur dans un vrai navigateur | Playwright (ordinateur et mobile) | données de démonstration |
| Sécurité | Des scénarios d'attaque contre l'API | Vitest, Supertest | PostgreSQL de test |
| Performance | Les temps de réponse sous charge | k6 | base dédiée |

- **Données reproductibles :** chaque test d'intégration vide la base puis crée les données dont il a besoin.
- **Données séparées :** les tests d'intégration refusent de démarrer si le nom de la base ne contient pas `test`.
- **Cas choisis :** nominal, limites (longueurs, dates, bornes) et erreurs, y compris des requêtes simultanées.
- **Automatisation :** la CI lance lint, typecheck, tests unitaires, d'intégration, de sécurité et E2E à chaque pull request et à chaque push sur `main`. Les tests de performance se lancent à la main : leurs mesures dépendent de la machine.

### Périmètre

Couvert : comptes et sessions, profil, tâches, projets et membres, filtres et recherche, tableau de bord, documentation de l'API.

Non couvert : les étiquettes et les commentaires (tables présentes en base, mais ni route ni écran) et un déploiement de production (il n'en existe pas).

## 3. Résultats par catégorie

### Tests unitaires et d'intégration

| Paquet | Commande | Résultat |
| --- | --- | --- |
| `shared` | `npm run test:unit -w shared` | 41 réussis |
| `backend` | `npm run test:unit -w backend` | 141 réussis |
| `frontend` | `npm run test:unit -w frontend` | 182 réussis |
| `backend`, avec PostgreSQL | `npm run test:integration` | 152 réussis |

| Couverture | Lignes | Branches | Fonctions |
| --- | --- | --- | --- |
| Backend (unitaires + intégration) | 99,59 % | 96,52 % | 100 % |
| Frontend (unitaires) | 93,78 % | 91,18 % | 91,27 % |

L'objectif était de 80 %. La couverture mesure les lignes exécutées, pas la qualité des vérifications : elle ne prouve pas à elle seule l'absence de défaut. `npm run test:coverage -w backend` seul affiche un chiffre plus bas, car les services ne sont exécutés que par les tests d'intégration. Le chiffre réuni s'obtient avec `npm run test:coverage:complete -w backend`, qui lance les deux suites ensemble.

### Tests end-to-end

`npm run test:e2e` : 46 exécutions réussies sur ordinateur et mobile, 2 ignorées car réservées au mobile, stables sur trois exécutions consécutives. Elles correspondent à 24 scénarios : 3 sur le démarrage et la navigation, 14 sur la page Tâches, 7 sur les comptes, le profil, les projets et leurs membres, l'attribution d'une tâche et le tableau de bord. Toutes les connexions passent par le vrai formulaire. Étapes et captures : [fiche E2E](fiches-de-tests/e2e.md).

L'affichage mobile et les messages d'erreur de chaque page ont en plus été vérifiés dans un navigateur, API en panne comprise : [fiche de vérification](fiches-de-tests/verification-manuelle.md).

**Limite :** un seul navigateur (Chromium) est testé.

### Tests de sécurité

`npm run test:security` : 29 réussis, SEC-01 à SEC-29 (SEC-29 a aussi une vérification unitaire dans `shared`).

| Thème | Identifiants | Ce qui est vérifié |
| --- | --- | --- |
| Mots de passe et sessions | SEC-01 à SEC-07, SEC-29 | hachage, jetons falsifiés ou expirés, attributs du cookie, routes privées |
| Force brute, découverte de comptes | SEC-08 à SEC-10 | blocage dès la 6e tentative, réponses identiques que l'e-mail existe ou non |
| Droits d'accès | SEC-11 à SEC-16 | données d'autrui, élévation de privilège, champs imposés par le client |
| Injections et entrées malformées | SEC-17 à SEC-23 | SQL, XSS, octet nul, URL mal encodée |
| Configuration HTTP | SEC-24 à SEC-28 | en-têtes, CORS, CSRF, taille des requêtes, messages d'erreur |

**Dépendances (`npm audit`) :** 5 vulnérabilités signalées, 4 élevées et 1 modérée. Voir RR-01.

### Tests de performance

`npm run test:perf -- --resultats` : 12 scénarios conformes sur 12, aucune requête en erreur. Détails et analyse : [perf/RESULTATS.md](../perf/RESULTATS.md).

| Mesure | p95 obtenu | Seuil |
| --- | --- | --- |
| Liste des tâches, 50 utilisateurs sans pause | 100 ms | 300 ms |
| 3 filtres combinés sur 10 000 tâches | 34 ms | 500 ms |
| Tableau de bord, 30 utilisateurs sans pause | 100 ms | 300 ms |
| Connexion, 10 utilisateurs sans pause | 749 ms | 1 000 ms |
| 200 utilisateurs qui naviguent | 16 ms | 500 ms |

La connexion a le moins de marge. Le chargement des pages (Lighthouse, prévu dans le plan) n'a pas été mesuré.

## 4. Anomalies

**Criticité :** _bloquante_ (une fonction essentielle est inutilisable), _majeure_ (exigence non respectée ou erreur sans contournement simple), _mineure_ (gêne limitée ou cas rare).

### Corrigées

| ID | Criticité | Anomalie | Correction | Test |
| --- | --- | --- | --- | --- |
| AN-01 | Majeure | Un mot de passe de plus de 72 octets (accents, emojis) était tronqué sans prévenir : sa fin ne comptait pas | Limite vérifiée en octets, avec un message clair | SEC-29 |
| AN-02 | Mineure | Un octet nul dans une requête provoquait une erreur 500 | Refusé avec une erreur 400 | SEC-21, SEC-22 |
| AN-03 | Mineure | Une URL mal encodée provoquait une erreur 500 | Refusée avec une erreur 400 | SEC-23 |
| AN-04 | Mineure | Le menu « Projets » n'était pas surligné sur la page d'un projet | Lien actif sur toutes les pages du projet | UT-FRONT-APP-02 |
| AN-05 | Majeure | Le formulaire de tâche n'avait ni « Projet » ni « Responsable » : aucun écran ne permettait d'attribuer une tâche, ni de filtrer par projet ou par un membre | Champs « Projet » (projets de l'utilisateur) et « Responsable » (membres du projet, ou le créateur pour une tâche personnelle) ; filtres « Projet » et « Responsable » (tous les membres du projet choisi) | UT-FRONT-ASSIGN-01 à 03, E2E-19 |
| AN-06 | Mineure | La recherche interprétait `%` et `_` comme des jokers : chercher `%` renvoyait toutes les tâches | Jokers échappés, comme dans la recherche d'utilisateurs | UT-TASK-FILTER-10, IT-TASK-29 |
| AN-07 | Mineure | Un membre retiré d'un projet à l'instant où on lui assignait une tâche pouvait en rester responsable | Vérification et écriture dans une même transaction, après un verrou partagé sur le projet que le retrait d'un membre verrouille aussi | IT-TASK-30 |
| AN-08 | Mineure | Sur mobile, une notification pouvait recouvrir les boutons d'une fenêtre | Notifications en haut de l'écran sur mobile | [vérification manuelle](fiches-de-tests/verification-manuelle.md) |
| AN-10 | Mineure | « Modifier » et « Supprimer » s'affichaient même sans le droit correspondant (le serveur refusait bien l'action) | L'API renvoie `canEdit` et `canDelete` pour chaque tâche ; l'interface masque les actions interdites | IT-TASK-27, IT-TASK-28, UT-FRONT-ASSIGN-04, E2E-20 |

### Ouvertes

| ID | Criticité | Anomalie | Contournement ou piste |
| --- | --- | --- | --- |
| AN-09 | Mineure | « Tout voir » des échéances proches montre aussi les tâches terminées de la période | Ajouter à l'API un filtre qui exclut un statut |

AN-07 a été trouvée par relecture du code : IT-TASK-30 lance l'attribution et le retrait en même temps, à plusieurs reprises, et vérifie qu'aucun non-membre ne reste responsable.

## 5. Risques résiduels

| ID | Risque | Niveau | Pourquoi il est accepté |
| --- | --- | --- | --- |
| RR-01 | 4 vulnérabilités élevées dans `effect` et `deepmerge-ts`, amenées par l'outil en ligne de commande de Prisma | Faible | Cet outil sert aux migrations et ne traite pas les requêtes des utilisateurs. Le seul correctif proposé revient à une ancienne version de Prisma. À revoir à la prochaine version |
| RR-02 | Une session ne peut pas être révoquée avant 7 jours, même après un changement de mot de passe | Moyen | Le cookie est inaccessible en JavaScript. Une vraie révocation demanderait une table de sessions |
| RR-03 | La limite de tentatives s'applique par e-mail : un même mot de passe essayé sur beaucoup de comptes n'est pas freiné, et un tiers peut bloquer un compte pendant une minute | Moyen | Suffisant pour un projet local. Une limite globale par IP serait à ajouter avant une mise en ligne |
| RR-04 | L'inscription n'est pas limitée : création de comptes en masse possible | Faible | Pas de mise en ligne prévue |
| RR-05 | La connexion plafonne à environ 14 par seconde et ralentit alors les autres requêtes | Faible | Largement suffisant pour une petite équipe |
| RR-06 | Les images Docker sont prévues pour le développement | Moyen | Pas de mise en production prévue |

Une personne qui quitte un projet garde l'accès aux tâches qu'elle y a créées : c'est un choix, décrit dans [api.md](api.md). Les autres limites connues sont dans [architecture.md](architecture.md), section 11.

## 6. Suite recommandée

1. Corriger AN-09, la dernière anomalie ouverte.
2. Tester l'interface sur Firefox et Safari.
3. Mesurer le chargement des pages (Lighthouse), prévu dans le plan et non réalisé.
