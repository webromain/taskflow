# Fiche de tests : affichage mobile et messages d'erreur

| | |
| --- | --- |
| **Objectif** | Vérifier que chaque page s'affiche correctement sur un téléphone et qu'une panne de l'API produit un message compréhensible, avec un moyen de réessayer |
| **Date** | 1er janvier 2027, branche `feat/finitions` |
| **Environnement** | `docker compose up`, données de démo, compte alice ; Chromium piloté par un script Playwright, appareil Pixel 7 (412 × 839) |
| **Méthode** | Parcours de toutes les pages ; mesure du débordement horizontal (`scrollWidth - innerWidth`) ; panne simulée en répondant 500 à toutes les routes `/api/*` sauf la session |
| **Résultat** | Aucun débordement horizontal ; chaque page qui charge des données affiche une alerte et un bouton « Réessayer » ; aucune erreur JavaScript (seules les réponses 401 et 404 attendues apparaissent dans la console) |

## Affichage mobile

| Page | Vérification | Débordement | Capture |
| --- | --- | --- | --- |
| Connexion | Formulaire pleine largeur, lien vers l'inscription | 0 px | [m-login](captures/manuel/m-login.png) |
| Connexion, champs vides | Erreur sous chaque champ | 0 px | [m-login-erreurs](captures/manuel/m-login-erreurs.png) |
| Tableau de bord | 3 compteurs sur une ligne, sections empilées | 0 px | [m-dashboard](captures/manuel/m-dashboard.png) |
| Tâches | Cartes empilées, filtres avancés repliés derrière « Filtres » | 0 px | [m-tasks](captures/manuel/m-tasks.png) |
| Nouvelle tâche | Fenêtre défilante, champs « Projet » et « Responsable » atteignables, boutons visibles | 0 px | [m-task-form-assign](captures/manuel/m-task-form-assign.png) |
| Projets | Cartes empilées | 0 px | [m-projects](captures/manuel/m-projects.png) |
| Détail d'un projet, onglets Tâches et Membres | Onglets lisibles, formulaire d'ajout de membre empilé | 0 px | [m-project](captures/manuel/m-project.png), [m-project-members](captures/manuel/m-project-members.png) |
| Profil | Deux formulaires empilés | 0 px | [m-profile](captures/manuel/m-profile.png) |
| Projet introuvable | Message et lien « Retour aux projets » | 0 px | [m-project-404](captures/manuel/m-project-404.png) |
| Page inconnue | Page 404 et lien de retour | 0 px | [m-404](captures/manuel/m-404.png) |

## Messages d'erreur (API en panne)

| Page | Message affiché | Réessayer | Capture |
| --- | --- | --- | --- |
| Tableau de bord | « Impossible de charger le tableau de bord. Erreur interne du serveur » | oui | [err-dashboard](captures/manuel/err-dashboard.png) |
| Tâches | « Impossible de charger les tâches. Erreur interne du serveur » | oui | [err-tasks](captures/manuel/err-tasks.png) |
| Projets | « Impossible de charger les projets. Erreur interne du serveur » | oui | [err-projects](captures/manuel/err-projects.png) |
| Détail d'un projet | « Impossible de charger le projet. Erreur interne du serveur » | oui | [err-project](captures/manuel/err-project.png) |
| Profil | La page ne charge rien : l'erreur d'un enregistrement s'affiche dans le formulaire | sans objet | couvert par `UT-FRONT-AUTH` |

Les messages par code d'erreur (401 session expirée, 403 action interdite, 404, réseau) sont vérifiés automatiquement par `UT-FRONT-TASKS`, `UT-FRONT-PROJ` et `UT-FRONT-AUTH` (voir le [cahier de tests](../cahier-de-tests.md)).

## Écart constaté puis corrigé

- **AN-08** : sur mobile, une notification pouvait recouvrir les boutons d'une fenêtre, ancrée en bas de l'écran. Les notifications s'affichent désormais en haut sur mobile (en bas à droite à partir de 640 px).
