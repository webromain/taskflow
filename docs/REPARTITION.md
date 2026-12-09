# Répartition du travail

Rendu : **dimanche 3 janvier 2027, 23h59**. Objectif : tout finir le **1er janvier**.

Chacun fait ses fonctionnalités **en entier** (back + front + tests). Les bases communes sont déjà en place, ce qui permet d'avancer sans attendre l'autre :

- les formats de données dans `shared/src/schemas/` ;
- la doc des routes dans `docs/api.md` ;
- les tables en base ;
- le middleware de connexion `requireAuth` ;
- les routes branchées dans l'API et les pages vides dans le front ;
- les fonctions pour créer des données de test (`backend/tests/helpers/`).

---

## Nicolas : comptes, projets, tableau de bord · tests de sécurité et de performance

**Sprint 1 (10 → 15 déc.) : comptes et profil**
- [ ] Back : `POST /auth/register`, `/auth/login`, `/auth/logout`, `GET /auth/me`, `PATCH /users/me`, `GET /users?search=`
- [ ] Back : limite de tentatives sur `/auth/login`
- [ ] Front : `AuthContext` + `useAuth()`, `ProtectedRoute`, pages Connexion / Inscription / Profil, bouton Déconnexion dans la barre de navigation
- [ ] Tests unitaires et d'intégration des comptes

**Sprint 2 (16 → 21 déc.) : projets et membres**
- [ ] Back : CRUD `/projects`, membres (ajout par e-mail, rôles, interdiction de retirer le dernier admin)
- [ ] Back : `isProjectMember()` et `isProjectAdmin()` dans `project.policy.ts`, **le 16 au plus tard** (Romain en a besoin)
- [ ] Front : liste des projets, détail d'un projet (infos, tâches, onglet Membres)
- [ ] Tests unitaires et d'intégration des projets

**Sprint 3 (22 → 27 déc.) : tableau de bord + sécurité**
- [ ] Back : `GET /dashboard`
- [ ] Front : 3 compteurs, sections « En retard » et « Échéances proches » (page `/`)
- [ ] **Au moins 10 tests de sécurité** dans `backend/tests/security/`

**Sprint 4 (28 déc. → 1er janv.) : performance + docs**
- [ ] **Au moins 10 tests de performance** avec k6 dans `perf/`
- [ ] Swagger + finalisation de `docs/api.md`, `docs/architecture.md`
- [ ] Rapport de synthèse qualité

---

## Romain : interface, tâches, filtres · tests E2E et cahier de tests

**Sprint 1 (10 → 15 déc.) : kit d'interface et tâches côté back**
- [ ] Composants dans `frontend/src/components/ui/` : `Button`, `Input`, `Select`, `Textarea`, `FormField`, `Modal`, `ConfirmDialog`, `Toast`, `Badge`, `EmptyState`, `Spinner` (avec tests)
- [ ] `isOverdue()`, `isDueSoon()`, droits sur les tâches (`canView`, `canEdit`, `canDelete`) + tests unitaires
- [ ] Back : CRUD `/tasks` + tests d'intégration

**Sprint 2 (16 → 21 déc.) : tâches côté front et filtres**
- [ ] Front : liste des tâches, formulaire de création et de modification, changement de statut, suppression avec confirmation, badge « En retard »
- [ ] Back : filtres combinés, recherche `q`, tri, pagination sur `GET /tasks`
- [ ] Front : barre de filtres gardée dans l'URL, recherche, message quand aucune tâche ne correspond

**Sprint 3 (22 → 27 déc.) : E2E + finitions**
- [ ] Jeu de données de démo (`backend/prisma/seed.ts`)
- [ ] **Au moins 10 tests E2E** avec Playwright dans `e2e/`
- [ ] Affichage mobile et messages d'erreur sur toutes les pages

**Sprint 4 (28 déc. → 1er janv.) : cahier de tests**
- [ ] Cahier de tests complet (toutes les catégories)
- [ ] Fiches de tests avec captures et rapports
- [ ] README final + vérification sur un clone neuf

---

## Ensemble

- [ ] **Romain, tout de suite :** cloner le dépôt, `cp .env.example .env`, `docker compose up --build`, et protéger la branche `main` sur GitHub
- [ ] **Avant de commencer :** relire ensemble `shared/src/schemas/` et `docs/api.md`, puis corriger ce qui ne vous convient pas
- [ ] **Samedi 2 janvier :** relecture croisée de tous les livrables et dernière exécution de tous les tests

## Quand l'un attend l'autre

| Romain attend… | En attendant |
|---|---|
| `isProjectMember` / `isProjectAdmin` de Nicolas (16 déc.) | Lire `ProjectMember` directement avec Prisma |
| Les routes projets de Nicolas, pour le sélecteur « Projet / Responsable » | Masquer ce champ |

| Nicolas attend… | En attendant |
|---|---|
| Le kit d'interface de Romain (12 déc.) | Coder avec des `<input>` et des `<button>` HTML simples, puis remplacer |
| Le jeu de données de démo de Romain, pour les tests de sécurité | Créer les données dans chaque test avec les fonctions de `backend/tests/helpers/` |

## Règles

- Une branche par tâche (`feat/...`), une pull request, relue par l'autre en moins de 24 h, fusionnée seulement si la CI est verte.
- Chacun ne modifie que ses propres dossiers. Pour un fichier commun (`shared/`, `app.ts`, `App.tsx`, `schema.prisma`), prévenir l'autre et faire une petite pull request.
- Identifiants des tests : `UT-AUTH-01`, `IT-TASK-03`, `E2E-05`, `SEC-02`, `PERF-07`…
- Chaque bug trouvé devient une issue GitHub (label `bug` + criticité) : elles serviront au rapport qualité.
