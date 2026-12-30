# Rapport de synthèse qualité

> Mesures du 30 décembre 2026, branche `feat/docs-quality`, qui réunit toutes les fonctionnalités.
> Chaque chiffre vient d'une exécution réelle ; les commandes sont en section 3.

## 1. Synthèse

| Catégorie | Cas exécutés | Réussis | Échoués |
| --- | --- | --- | --- |
| Unitaires | 359 | 359 | 0 |
| Intégration | 148 | 148 | 0 |
| End-to-end | 32 | 32 | 0 |
| Sécurité | 29 | 29 | 0 |
| Performance | 12 | 12 | 0 |

Couverture des lignes : **99,58 %** côté backend (tests unitaires et d'intégration réunis), **94,02 %** côté frontend.

**Conclusion générale :** l'application est utilisable et ses règles d'accès sont solides. Aucune anomalie bloquante n'est ouverte. **Une anomalie majeure le reste : aucun écran ne permet d'attribuer une tâche à un membre, ni de filtrer librement par projet ou par responsable** (AN-05). Les tests ont permis de trouver et de corriger quatre anomalies avant la livraison.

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
| `backend` | `npm run test:unit -w backend` | 140 réussis |
| `frontend` | `npm run test:unit -w frontend` | 178 réussis |
| `backend`, avec PostgreSQL | `npm run test:integration` | 148 réussis |

| Couverture | Lignes | Branches | Fonctions |
| --- | --- | --- | --- |
| Backend (unitaires + intégration) | 99,58 % | 96,81 % | 100 % |
| Frontend (unitaires) | 94,02 % | 91,08 % | 91,1 % |

L'objectif était de 80 %. La couverture mesure les lignes exécutées, pas la qualité des vérifications : elle ne prouve pas à elle seule l'absence de défaut. `npm run test:coverage -w backend` seul affiche un chiffre plus bas, car les services ne sont exécutés que par les tests d'intégration. Le chiffre réuni a été obtenu en lançant les deux suites ensemble, avec une configuration temporaire qui n'est pas dans le dépôt.

### Tests end-to-end

`npm run test:e2e` : 32 exécutions réussies sur ordinateur et mobile, 2 ignorées car réservées au mobile. Elles correspondent à 17 scénarios : 3 sur le démarrage et la navigation, 14 sur la page Tâches.

**Limite :** ces scénarios couvrent surtout les tâches. L'inscription passe par le vrai formulaire, mais le profil, les projets et le tableau de bord n'ont pas de scénario E2E enregistré. Ils sont couverts par les tests unitaires et d'intégration, et ont été vérifiés dans un navigateur au moment de leur livraison (parcours à deux utilisateurs : création d'un projet, ajout d'un membre, départ, suppression).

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
| AN-04 | Mineure | Le menu « Projets » n'était pas surligné sur la page d'un projet | Lien actif sur toutes les pages du projet | `App.test.tsx` |

### Ouvertes

| ID | Criticité | Anomalie | Contournement ou piste |
| --- | --- | --- | --- |
| AN-05 | **Majeure** | Le sujet demande d'attribuer une tâche à un membre et de filtrer par projet et par responsable. Le formulaire de tâche n'a ni champ « Projet » ni champ « Responsable » ; la page Tâches n'a pas de choix du projet, et son filtre « Responsable » se limite à « Moi » et « Personne » | L'API gère déjà ces cas. Une tâche de projet se crée depuis la page du projet, qui propose aussi un lien vers ses tâches filtrées. **Rien ne permet d'attribuer une tâche depuis l'interface** |
| AN-06 | Mineure | La recherche interprète `%` et `_` comme des jokers : chercher `%` renvoie toutes les tâches. Aucune donnée d'autrui n'est exposée | Échapper ces caractères dans `task.query.ts`, comme le fait déjà la recherche d'utilisateurs |
| AN-07 | Mineure | Si un membre est retiré d'un projet à l'instant où on lui assigne une tâche, il peut en rester responsable | Vérifier et écrire dans la même transaction (`task.service.ts`) |
| AN-08 | Mineure | Sur mobile, une notification peut recouvrir les boutons d'une fenêtre ouverte | Fermer la notification, ou la placer en haut de l'écran |
| AN-09 | Mineure | « Tout voir » des échéances proches montre aussi les tâches terminées de la période | Ajouter à l'API un filtre qui exclut un statut |
| AN-10 | Mineure | Les boutons « Modifier » et « Supprimer » s'affichent même sans le droit correspondant. Le serveur refuse bien l'action (403) | Masquer les boutons selon les droits |

AN-05 à AN-08 et AN-10 concernent la page Tâches et le kit d'interface. AN-07 a été trouvée par relecture du code et n'a pas été reproduite.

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

1. Corriger AN-05 avant le rendu : c'est la seule anomalie ouverte qui touche une exigence explicite du sujet.
2. Corriger AN-06, rapide et sans risque.
3. Ajouter des scénarios E2E sur les comptes, les projets et le tableau de bord.
