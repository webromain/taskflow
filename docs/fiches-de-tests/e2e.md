# Fiche de tests : end-to-end (Playwright)

| | |
| --- | --- |
| **Objectif** | Vérifier les parcours d'un utilisateur dans un vrai navigateur, du clic jusqu'à la base de données |
| **Outil** | Playwright 1.65, Chromium ; projets `desktop` (Desktop Chrome) et `mobile` (Pixel 7, 412 × 839) |
| **Environnement** | Application complète lancée par `docker compose up` (front Vite, API Express, PostgreSQL 16) |
| **Données** | Avant l'exécution, `e2e/global-setup.ts` recharge les données de démo (`backend/prisma/seed.ts` : 4 comptes, 3 projets, 19 tâches, échéances calculées par rapport au jour). Les scénarios qui écrivent utilisent des tâches personnelles ou des comptes créés à la volée, pour que les tests restent indépendants même en parallèle |
| **Connexion** | Toujours par le vrai formulaire `/login` (ou `/register`) : aucun jeton fabriqué |
| **Commande** | `npm run test:e2e` puis `npx playwright show-report` |
| **Résultat** | 24 scénarios, 48 exécutions : **46 réussies, 2 ignorées** (E2E-00c et E2E-14 ne concernent que le mobile), 0 échec. Stables sur 3 exécutions consécutives (`--repeat-each=3` : 138 réussies) |
| **Statut par scénario** | [cahier de tests, section 6](../cahier-de-tests.md#6-tests-end-to-end) |

Comptes de démo (mot de passe `Demo1234`) : **alice** voit 17 tâches (10 à faire, 3 en cours, 4 terminées, dont 3 en retard) ; **david** en voit 6.

## Démarrage et navigation ([e2e/smoke.spec.ts](../../e2e/smoke.spec.ts))

| ID | Préconditions et données | Étapes | Résultat attendu | Preuve |
| --- | --- | --- | --- | --- |
| E2E-00a | Aucune session | Appeler `/api/health`, ouvrir `/` | L'API répond `ok` avec la base ; le visiteur est renvoyé vers `/login`, formulaire utilisable | [desktop](captures/E2E-00a-connexion-desktop.png), [mobile](captures/E2E-00a-connexion-mobile.png) |
| E2E-00b | Compte créé par l'inscription | Ouvrir une URL inconnue, cliquer « Retour à l'accueil » | Page « Page introuvable », puis retour sur `/` | rapport HTML |
| E2E-00c | Mobile, compte créé | Ouvrir le menu, choisir « Tâches » | Le menu s'ouvre (avec « Déconnexion »), mène à `/tasks` et se referme | rapport HTML |

## Page Tâches ([e2e/tasks.spec.ts](../../e2e/tasks.spec.ts))

| ID | Préconditions et données | Étapes | Résultat attendu | Preuve |
| --- | --- | --- | --- | --- |
| E2E-01 | alice | Ouvrir `/tasks` | « 17 tâches » ; « Renouveler le certificat SSL » a les badges « En retard » et « Priorité élevée » et sa description ; « Maquettes… » montre son projet et sa responsable | [desktop](captures/E2E-01-liste-desktop.png), [mobile](captures/E2E-01-liste-mobile.png) |
| E2E-02 | david | Ouvrir `/tasks` | 6 tâches ; ni la tâche personnelle d'Alice, ni le projet « Site vitrine » dont il n'est pas membre | rapport HTML |
| E2E-03 | bob | « Nouvelle tâche », titre unique, description, priorité élevée, échéance 15/06/2030, créer | Fenêtre fermée, notification « Tâche créée », la tâche apparaît avec ses informations et le statut « À faire » | rapport HTML |
| E2E-04 | bob | « Nouvelle tâche », valider sans titre, puis « Annuler » | « Le titre est obligatoire », champ marqué invalide, fenêtre ouverte ; après annulation, aucune tâche ajoutée | rapport HTML |
| E2E-05 | bob, tâche créée par l'API | « Modifier », changer titre et priorité, enregistrer | Notification « Tâche modifiée », nouveau titre et priorité affichés, ancien titre disparu | rapport HTML |
| E2E-06 | bob, tâche échue le 01/01/2000 | Choisir « Terminée » dans la liste, recharger | Badge « En retard » retiré, statut conservé après rechargement | rapport HTML |
| E2E-07 | bob, tâche créée par l'API | « Supprimer » puis « Annuler » ; « Supprimer » puis confirmer ; recharger | La tâche reste après annulation, disparaît après confirmation (notification), et ne revient pas | rapport HTML |
| E2E-08 | alice | Taper « CERTIFICAT » dans la recherche | URL `?q=CERTIFICAT`, une seule tâche, « 1 tâche correspondant aux filtres » (casse ignorée) | rapport HTML |
| E2E-09 | alice | Filtrer « En cours » et « Élevée », recharger | URL avec les deux filtres, 3 tâches, filtres et liste identiques après rechargement | rapport HTML |
| E2E-10 | alice | Cocher « Seulement les tâches en retard » | URL `?overdue=true`, 3 tâches, toutes « En retard » | rapport HTML |
| E2E-11 | alice | Ouvrir `/tasks?q=introuvable-xyz&priority=LOW`, réinitialiser | Message « Aucune tâche ne correspond à ces filtres », puis URL `/tasks`, 17 tâches, recherche vidée | [desktop](captures/E2E-11-aucun-resultat-desktop.png), [mobile](captures/E2E-11-aucun-resultat-mobile.png) |
| E2E-12 | alice | Ouvrir `/tasks?status=TODO&sort=dueDate` | 10 tâches, la plus en retard d'abord, les tâches sans échéance en dernier | rapport HTML |
| E2E-13 | chloe + 15 tâches créées par l'API | Ouvrir `/tasks`, « Suivant » | 20 tâches en page 1, « Précédent » désactivé ; page 2 dans l'URL | rapport HTML |
| E2E-14 | Mobile, alice | Ouvrir `/tasks?priority=HIGH`, déplier « Filtres (1) » | Filtres avancés repliés au départ, la liste visible ; une fois dépliés, la priorité choisie est affichée | [mobile](captures/E2E-14-filtres-mobile-mobile.png) |

## Comptes, projets, attribution, tableau de bord ([e2e/parcours.spec.ts](../../e2e/parcours.spec.ts))

| ID | Préconditions et données | Étapes | Résultat attendu | Preuve |
| --- | --- | --- | --- | --- |
| E2E-15 | Aucune session | S'inscrire, se déconnecter, ouvrir `/tasks`, se reconnecter | Tableau de bord après l'inscription ; `/login` après la déconnexion et pour `/tasks` ; retour sur `/tasks` après la connexion | rapport HTML |
| E2E-16 | Compte créé puis session effacée | Se connecter avec un mauvais mot de passe, puis champs vides | « Email ou mot de passe incorrect », pas de session ; champs vides signalés invalides | [desktop](captures/E2E-16-connexion-refusee-desktop.png), [mobile](captures/E2E-16-connexion-refusee-mobile.png) |
| E2E-17 | Compte créé | Profil, changer le nom, enregistrer, recharger | « Profil mis à jour », nouveau nom conservé | rapport HTML |
| E2E-18 | Deux comptes créés, deux navigateurs | Le premier crée un projet et ajoute le second par son e-mail | Le second voit le projet dans sa liste | [desktop](captures/E2E-18-membres-desktop.png), [mobile](captures/E2E-18-membres-mobile.png) |
| E2E-19 | Idem, projet avec un membre | Créer une tâche avec projet et responsable ; filtrer par projet puis par ce membre ; le membre filtre « Moi » | « Responsable : … » affiché ; les deux filtres dans l'URL, 1 tâche ; le membre retrouve la tâche (anomalie AN-05 corrigée) | rapport HTML |
| E2E-20 | Idem, tâche créée par l'admin | Le simple membre ouvre `/tasks` | Aucun bouton ni sélecteur de statut sur cette tâche ; l'admin, lui, voit « Supprimer » (anomalie AN-10 corrigée) | rapport HTML |
| E2E-21 | alice | Ouvrir le tableau de bord, cliquer « À faire » | Compteurs 10 / 3 / 4, 3 tâches en retard dont le certificat SSL ; `/tasks?status=TODO` avec 10 tâches | [desktop](captures/E2E-21-tableau-de-bord-desktop.png), [mobile](captures/E2E-21-tableau-de-bord-mobile.png) |

« rapport HTML » : les étapes, durées et éventuelles traces sont dans `npx playwright show-report` (non versionné, régénéré à chaque exécution).

## Observations

- Les captures sont extraites du rapport de l'exécution du 1er janvier 2027 par `npm run docs:tests`.
- E2E-16 utilise un compte jetable : la limite de 5 échecs par minute et par e-mail bloquerait sinon les comptes de démo pour les autres scénarios (c'est le comportement voulu, vérifié par SEC-08 à SEC-10).
- Limite : un seul navigateur (Chromium). Firefox et Safari ne sont pas testés.
