import { DUE_SOON_DAYS, taskQuerySchema } from '@taskflow/shared';
import { AUTH_COOKIE_NAME } from '../../lib/authCookie';
import { LOGIN_MAX_FAILURES } from '../../middlewares/loginRateLimit';
import { userSearchQuerySchema } from '../users/user.rules';
import {
  body,
  errors,
  forbidden,
  invalidData,
  invalidJson,
  noContent,
  ok,
  pathId,
  privateRoute,
  publicRoute,
  queryParams,
  type Operation,
} from './openapi.builders';
import { buildComponentSchemas } from './openapi.schemas';

/**
 * Spécification OpenAPI 3.0 de l'API, affichée par Swagger UI sur /api/docs.
 *
 * Route ajoutée ou modifiée : mettre à jour `paths` ci-dessous. Le test UT-DOC-01 échoue si une
 * route montée dans Express n'est pas documentée (ou l'inverse).
 */

// ---------------------------------------------------------------------------
// Exemples (cohérents avec les données de démonstration de prisma/seed.ts)
// ---------------------------------------------------------------------------

const alice = {
  id: 'cmbalice0000008l4a1b2c3d4',
  name: 'Alice Martin',
  email: 'alice@taskflow.dev',
};
const bob = { id: 'cmbbob000000108l4e5f6g7h8', name: 'Bob Durand', email: 'bob@taskflow.dev' };
const projectId = 'cmbprojet000208l4i9j0k1l2';
const taskId = 'cmbtache0000308l4m3n4o5p6';
const createdAt = '2026-12-09T10:00:00.000Z';
const updatedAt = '2026-12-21T15:30:00.000Z';

const session = { user: { ...alice, createdAt } };
const aliceMember = {
  userId: alice.id,
  name: alice.name,
  email: alice.email,
  role: 'ADMIN',
  joinedAt: createdAt,
};
const bobMember = {
  userId: bob.id,
  name: bob.name,
  email: bob.email,
  role: 'MEMBER',
  joinedAt: '2026-12-10T09:00:00.000Z',
};
const newProject = {
  id: projectId,
  name: 'Site vitrine',
  description: 'Refonte du site de l’agence',
  endDate: '2027-03-31',
  myRole: 'ADMIN',
  memberCount: 1,
  taskCounts: { TODO: 0, IN_PROGRESS: 0, DONE: 0 },
  createdAt,
  updatedAt: createdAt,
};
const project = {
  ...newProject,
  memberCount: 2,
  taskCounts: { TODO: 4, IN_PROGRESS: 2, DONE: 3 },
  updatedAt,
};
const task = {
  id: taskId,
  title: 'Écrire le rapport',
  description: null,
  priority: 'HIGH',
  status: 'TODO',
  dueDate: '2027-01-03',
  isOverdue: false,
  isDueSoon: false,
  project: { id: projectId, name: project.name },
  creator: alice,
  assignee: bob,
  canEdit: true,
  canDelete: true,
  createdAt,
  updatedAt,
};

// ---------------------------------------------------------------------------
// Éléments communs
// ---------------------------------------------------------------------------

const sessionCookieHeader = {
  'Set-Cookie': {
    description: `Cookie \`${AUTH_COOKIE_NAME}\` (JWT) : HttpOnly, SameSite=Strict, 7 jours, Secure en production`,
    schema: { type: 'string' },
  },
};

const projectNotFound = { code: 'NOT_FOUND', message: 'Projet introuvable' };
const projectNotFoundResponse = errors('Projet inexistant, ou dont vous n’êtes pas membre', {
  'projet introuvable': projectNotFound,
});
const memberNotFoundResponse = errors('Projet invisible, ou utilisateur visé non membre', {
  'projet introuvable': projectNotFound,
  'membre introuvable': {
    code: 'NOT_FOUND',
    message: 'Cet utilisateur n’est pas membre du projet',
  },
});
const taskNotFoundResponse = errors('Tâche inexistante, ou que vous ne pouvez pas voir', {
  'tâche introuvable': { code: 'NOT_FOUND', message: 'Tâche introuvable' },
});
const adminOnly = forbidden('Seul un administrateur du projet peut faire cette action');
const lastAdminResponse = errors('Le projet se retrouverait sans administrateur', {
  'dernier administrateur': {
    code: 'CONFLICT',
    message:
      'Le projet doit garder au moins un administrateur. Nommez d’abord un autre administrateur.',
  },
});
const emailTaken = { code: 'CONFLICT', message: 'Cette adresse e-mail est déjà utilisée' };

const invalidBody = (field: string, message: string) =>
  errors('Corps invalide', {
    'champ invalide': invalidData(field, message),
    'JSON mal formé': invalidJson,
  });
const invalidAssignee = (message: string) => ({
  code: 'BAD_REQUEST',
  message,
  details: [{ field: 'assigneeId', message }],
});
const invalidTaskBody = errors('Corps invalide, ou responsable non autorisé', {
  'champ invalide': invalidData('title', 'Le titre est obligatoire'),
  'responsable non membre du projet': invalidAssignee('Le responsable doit être membre du projet'),
  'tâche personnelle assignée à un autre': invalidAssignee(
    'Une tâche personnelle ne peut être assignée qu’à son créateur',
  ),
  'JSON mal formé': invalidJson,
});
const foreignProject = {
  code: 'FORBIDDEN',
  message: 'Vous n’êtes pas membre de ce projet',
};

const projectIdParam = pathId('id', 'Identifiant du projet');
const userIdParam = pathId('userId', 'Identifiant de l’utilisateur visé');
const taskIdParam = pathId('id', 'Identifiant de la tâche');

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

type HttpMethod = 'get' | 'post' | 'patch' | 'delete';

const paths: Record<string, Partial<Record<HttpMethod, Operation>>> = {
  '/health': {
    get: publicRoute('Santé', {
      operationId: 'getHealth',
      summary: 'État de l’API et de la base de données',
      responses: {
        200: ok('L’API et la base répondent', 'HealthResponse', {
          status: 'ok',
          db: 'up',
          timestamp: createdAt,
        }),
        503: ok('La base ne répond pas', 'HealthResponse', {
          status: 'degraded',
          db: 'down',
          timestamp: createdAt,
        }),
      },
    }),
  },

  '/auth/register': {
    post: publicRoute('Auth', {
      operationId: 'register',
      summary: 'Créer un compte',
      description:
        'Crée le compte et ouvre la session. L’e-mail est normalisé (minuscules, sans espaces autour) ' +
        'et unique. Les champs non prévus sont ignorés.',
      requestBody: body('RegisterInput', {
        name: 'Emma Petit',
        email: 'emma@taskflow.dev',
        password: 'Motdepasse1',
      }),
      responses: {
        201: ok('Compte créé, session ouverte', 'AuthResponse', session, sessionCookieHeader),
        400: invalidBody('password', 'Le mot de passe doit contenir au moins 8 caractères'),
        409: errors('E-mail déjà utilisé', { 'e-mail pris': emailTaken }),
      },
    }),
  },
  '/auth/login': {
    post: publicRoute('Auth', {
      operationId: 'login',
      summary: 'Se connecter',
      description:
        `Après ${LOGIN_MAX_FAILURES} échecs (401) en une minute pour un même couple IP + e-mail, les ` +
        'tentatives suivantes reçoivent 429, même avec le bon mot de passe. Les connexions réussies et les ' +
        'requêtes invalides ne sont pas comptées.',
      requestBody: body('LoginInput', { email: alice.email, password: 'Demo1234' }),
      responses: {
        200: ok('Session ouverte', 'AuthResponse', session, sessionCookieHeader),
        400: invalidBody('email', 'Format d’adresse e-mail invalide'),
        401: errors('Identifiants incorrects : même message que l’e-mail existe ou non', {
          'identifiants incorrects': {
            code: 'UNAUTHORIZED',
            message: 'Email ou mot de passe incorrect',
          },
        }),
        429: errors(
          'Trop de tentatives ratées',
          {
            'trop de tentatives': {
              code: 'TOO_MANY_REQUESTS',
              message: 'Trop de tentatives de connexion. Réessayez dans une minute.',
            },
          },
          {
            'Retry-After': {
              description: 'Secondes à attendre avant de réessayer',
              schema: { type: 'integer' },
            },
          },
        ),
      },
    }),
  },
  '/auth/logout': {
    post: publicRoute('Auth', {
      operationId: 'logout',
      summary: 'Se déconnecter',
      description: 'Supprime le cookie de session. Répond 204 même sans session.',
      responses: {
        204: noContent('Cookie supprimé', {
          'Set-Cookie': {
            description: `Cookie \`${AUTH_COOKIE_NAME}\` vidé et expiré`,
            schema: { type: 'string' },
          },
        }),
      },
    }),
  },
  '/auth/me': {
    get: privateRoute('Auth', {
      operationId: 'getMe',
      summary: 'Utilisateur connecté',
      responses: { 200: ok('Utilisateur de la session', 'AuthResponse', session) },
    }),
  },

  '/users/me': {
    patch: privateRoute('Utilisateurs', {
      operationId: 'updateMe',
      summary: 'Modifier son profil',
      description:
        'Au moins un champ. `newPassword` exige `currentPassword` ; `currentPassword` est vérifié dès ' +
        'qu’il est fourni. Les champs non prévus sont refusés.',
      requestBody: body('UpdateProfileInput', { name: 'Alice Martin-Leroy' }),
      responses: {
        200: ok('Profil à jour', 'AuthResponse', {
          user: { ...session.user, name: 'Alice Martin-Leroy' },
        }),
        400: invalidBody(
          'currentPassword',
          'Le mot de passe actuel est obligatoire pour en définir un nouveau',
        ),
        401: errors(
          'Pas de session valide, ou mot de passe actuel incorrect (reconnaissable à `details`)',
          {
            'mot de passe actuel incorrect': {
              code: 'UNAUTHORIZED',
              message: 'Mot de passe actuel incorrect',
              details: [{ field: 'currentPassword', message: 'Mot de passe actuel incorrect' }],
            },
            'non connecté': { code: 'UNAUTHORIZED', message: 'Authentification requise' },
          },
        ),
        409: errors('E-mail déjà utilisé par un autre compte', { 'e-mail pris': emailTaken }),
      },
    }),
  },
  '/users': {
    get: privateRoute('Utilisateurs', {
      operationId: 'searchUsers',
      summary: 'Chercher un utilisateur',
      parameters: queryParams(userSearchQuerySchema, {
        search: 'Partie du nom ou de l’e-mail, sans tenir compte de la casse',
      }),
      responses: {
        200: ok('10 résultats au maximum, triés par nom', { arrayOf: 'UserSummary' }, [alice]),
        400: errors('Recherche absente, trop courte ou trop longue', {
          'trop courte': invalidData('search', 'La recherche doit contenir au moins 2 caractères'),
        }),
      },
    }),
  },

  '/projects': {
    get: privateRoute('Projets', {
      operationId: 'listProjects',
      summary: 'Mes projets',
      responses: {
        200: ok(
          'Projets dont je suis membre, du plus récent au plus ancien',
          { arrayOf: 'ProjectDto' },
          [project],
        ),
      },
    }),
    post: privateRoute('Projets', {
      operationId: 'createProject',
      summary: 'Créer un projet',
      description: 'L’utilisateur connecté en devient ADMIN.',
      requestBody: body('CreateProjectInput', {
        name: newProject.name,
        description: newProject.description,
        endDate: newProject.endDate,
      }),
      responses: {
        201: ok('Projet créé', 'ProjectDto', newProject),
        400: invalidBody('name', 'Le nom du projet est obligatoire'),
      },
    }),
  },
  '/projects/{id}': {
    get: privateRoute('Projets', {
      operationId: 'getProject',
      summary: 'Détail d’un projet et de ses membres',
      description: 'Droits : membre. Les tâches s’obtiennent avec `GET /tasks?projectId=…`.',
      parameters: [projectIdParam],
      responses: {
        200: ok('Projet', 'ProjectDetailDto', { ...project, members: [aliceMember, bobMember] }),
        404: projectNotFoundResponse,
      },
    }),
    patch: privateRoute('Projets', {
      operationId: 'updateProject',
      summary: 'Modifier un projet',
      description:
        'Droits : ADMIN. Au moins un champ ; `null` efface la description ou la date de fin.',
      parameters: [projectIdParam],
      requestBody: body('UpdateProjectInput', { name: 'Site vitrine 2027', endDate: null }),
      responses: {
        200: ok('Projet à jour', 'ProjectDto', {
          ...project,
          name: 'Site vitrine 2027',
          endDate: null,
        }),
        400: invalidBody('name', 'Le nom du projet est obligatoire'),
        403: adminOnly,
        404: projectNotFoundResponse,
      },
    }),
    delete: privateRoute('Projets', {
      operationId: 'deleteProject',
      summary: 'Supprimer un projet, ses membres et ses tâches',
      description: 'Droits : ADMIN. Suppression définitive.',
      parameters: [projectIdParam],
      responses: {
        204: noContent('Projet supprimé'),
        403: adminOnly,
        404: projectNotFoundResponse,
      },
    }),
  },

  '/projects/{id}/members': {
    get: privateRoute('Membres', {
      operationId: 'listMembers',
      summary: 'Membres d’un projet',
      description: 'Droits : membre.',
      parameters: [projectIdParam],
      responses: {
        200: ok('Membres, dans l’ordre d’arrivée', { arrayOf: 'MemberDto' }, [
          aliceMember,
          bobMember,
        ]),
        404: projectNotFoundResponse,
      },
    }),
    post: privateRoute('Membres', {
      operationId: 'addMember',
      summary: 'Ajouter un utilisateur existant par son e-mail',
      description: 'Droits : ADMIN.',
      parameters: [projectIdParam],
      requestBody: body('AddMemberInput', { email: bob.email, role: 'MEMBER' }),
      responses: {
        201: ok('Membre ajouté', 'MemberDto', bobMember),
        400: invalidBody('email', 'Format d’adresse e-mail invalide'),
        403: adminOnly,
        404: errors('Projet invisible, ou e-mail inconnu (reconnaissable à `details`)', {
          'projet introuvable': projectNotFound,
          'e-mail inconnu': {
            code: 'NOT_FOUND',
            message: 'Aucun utilisateur n’a cette adresse e-mail',
            details: [{ field: 'email', message: 'Aucun utilisateur n’a cette adresse e-mail' }],
          },
        }),
        409: errors('Déjà membre (le rôle existant est conservé)', {
          'déjà membre': {
            code: 'CONFLICT',
            message: 'Cet utilisateur est déjà membre du projet',
            details: [{ field: 'email', message: 'Cet utilisateur est déjà membre du projet' }],
          },
        }),
      },
    }),
  },
  '/projects/{id}/members/{userId}': {
    patch: privateRoute('Membres', {
      operationId: 'updateMemberRole',
      summary: 'Changer le rôle d’un membre',
      description: 'Droits : ADMIN.',
      parameters: [projectIdParam, userIdParam],
      requestBody: body('UpdateMemberRoleInput', { role: 'ADMIN' }),
      responses: {
        200: ok('Rôle à jour', 'MemberDto', { ...bobMember, role: 'ADMIN' }),
        400: invalidBody('role', 'Rôle invalide'),
        403: adminOnly,
        404: memberNotFoundResponse,
        409: lastAdminResponse,
      },
    }),
    delete: privateRoute('Membres', {
      operationId: 'removeMember',
      summary: 'Retirer un membre, ou quitter le projet',
      description:
        'Droits : ADMIN, ou soi-même pour quitter le projet. Les tâches de ce projet assignées au membre ' +
        'retiré se retrouvent sans responsable.',
      parameters: [projectIdParam, userIdParam],
      responses: {
        204: noContent('Membre retiré'),
        403: forbidden('Seul un administrateur du projet peut retirer un autre membre'),
        404: memberNotFoundResponse,
        409: lastAdminResponse,
      },
    }),
  },

  '/tasks': {
    get: privateRoute('Tâches', {
      operationId: 'listTasks',
      summary: 'Lister, filtrer et rechercher les tâches visibles',
      description:
        'Renvoie les tâches dont je suis créateur ou responsable, et celles des projets dont je suis membre. ' +
        'Tous les filtres sont facultatifs et combinés en ET.',
      parameters: queryParams(taskQuerySchema, {
        page: 'Numéro de page, à partir de 1',
        pageSize: 'Nombre de tâches par page',
        projectId: 'Un projet non accessible donne une liste vide',
        assigneeId: 'Identifiant, `me` (moi) ou `none` (sans responsable)',
        dueFrom: 'Échéance minimale, incluse',
        dueTo: 'Échéance maximale, incluse (400 si antérieure à `dueFrom`)',
        overdue: 'En retard = échéance passée et statut différent de DONE',
        q: 'Recherche dans le titre, sans tenir compte de la casse',
        sort: 'Préfixe `-` : ordre décroissant. Les tâches sans échéance passent en dernier',
      }),
      responses: {
        200: ok('Page de résultats', 'PaginatedTasks', {
          items: [task],
          total: 1,
          page: 1,
          pageSize: 20,
        }),
        400: errors('Paramètre invalide', {
          'statut inconnu': invalidData('status', 'Statut invalide'),
          'dates incohérentes': invalidData(
            'dueTo',
            'La date de début doit être antérieure ou égale à la date de fin',
          ),
        }),
      },
    }),
    post: privateRoute('Tâches', {
      operationId: 'createTask',
      summary: 'Créer une tâche',
      description:
        'Sans `projectId`, la tâche est personnelle et ne peut être assignée qu’à soi-même. Dans un projet, ' +
        'le responsable doit en être membre. Les champs non prévus (`creatorId`…) sont refusés.',
      requestBody: body('CreateTaskInput', {
        title: 'Écrire le rapport',
        priority: 'HIGH',
        dueDate: '2027-01-03',
      }),
      responses: {
        201: ok('Tâche créée', 'TaskDto', {
          ...task,
          project: null,
          assignee: null,
          updatedAt: createdAt,
        }),
        400: invalidTaskBody,
        403: errors('Projet inexistant, ou dont vous n’êtes pas membre', {
          'projet étranger': foreignProject,
        }),
      },
    }),
  },
  '/tasks/{id}': {
    get: privateRoute('Tâches', {
      operationId: 'getTask',
      summary: 'Détail d’une tâche',
      parameters: [taskIdParam],
      responses: { 200: ok('Tâche', 'TaskDto', task), 404: taskNotFoundResponse },
    }),
    patch: privateRoute('Tâches', {
      operationId: 'updateTask',
      summary: 'Modifier une tâche',
      description:
        'Droits : créateur, responsable ou ADMIN du projet. Au moins un champ ; `null` efface la ' +
        'description, l’échéance, le projet ou le responsable.',
      parameters: [taskIdParam],
      requestBody: body('UpdateTaskInput', { status: 'DONE' }),
      responses: {
        200: ok('Tâche à jour', 'TaskDto', { ...task, status: 'DONE' }),
        400: invalidTaskBody,
        403: errors('Modification interdite, ou projet cible dont vous n’êtes pas membre', {
          'modification interdite': {
            code: 'FORBIDDEN',
            message: 'Vous ne pouvez pas modifier cette tâche',
          },
          'projet étranger': foreignProject,
        }),
        404: taskNotFoundResponse,
      },
    }),
    delete: privateRoute('Tâches', {
      operationId: 'deleteTask',
      summary: 'Supprimer une tâche',
      description: 'Droits : créateur ou ADMIN du projet. Suppression définitive.',
      parameters: [taskIdParam],
      responses: {
        204: noContent('Tâche supprimée'),
        403: forbidden('Vous ne pouvez pas supprimer cette tâche'),
        404: taskNotFoundResponse,
      },
    }),
  },

  '/dashboard': {
    get: privateRoute('Tableau de bord', {
      operationId: 'getDashboard',
      summary: 'Compteurs, tâches en retard et échéances proches',
      description:
        'Même périmètre que `GET /tasks`. Échéance proche : entre aujourd’hui et dans ' +
        `${DUE_SOON_DAYS} jours (date UTC du serveur). Les deux listes excluent les tâches terminées et sont ` +
        'triées par échéance croissante.',
      responses: {
        200: ok('Indicateurs', 'DashboardDto', {
          counts: { TODO: 4, IN_PROGRESS: 2, DONE: 3 },
          overdue: [{ ...task, dueDate: '2026-12-20', isOverdue: true }],
          dueSoon: [],
        }),
      },
    }),
  },
};

export function buildOpenApiDocument() {
  return {
    openapi: '3.0.3',
    info: {
      title: 'API TaskFlow',
      version: '1.0.0',
      description: [
        'Gestion de tâches, de projets et de leurs membres.',
        '**Essayer une route protégée** : exécuter d’abord `POST /auth/login` avec « Try it out ». ' +
          `Le navigateur garde le cookie \`${AUTH_COOKIE_NAME}\` (HttpOnly) et le renvoie automatiquement. ` +
          'Le bouton « Authorize » est inutile : un navigateur interdit à une page de fixer un cookie elle-même. ' +
          '⚠️ Les requêtes modifient réellement la base.',
        'Toutes les erreurs ont la forme `{ "error": { "code", "message", "details"? } }`. ' +
          'Une route inconnue répond 404 `NOT_FOUND`, une URL mal encodée 400 `BAD_REQUEST`. Les longueurs minimales s’appliquent après suppression ' +
          'des espaces autour du texte (sauf pour les mots de passe).',
      ].join('\n\n'),
    },
    // Relative : « Try it out » fonctionne sur le port de l'API comme à travers le proxy du front.
    servers: [{ url: '/api', description: 'Serveur qui affiche cette page' }],
    tags: [
      { name: 'Santé' },
      { name: 'Auth', description: 'Inscription, connexion, session' },
      { name: 'Utilisateurs' },
      { name: 'Projets' },
      { name: 'Membres', description: 'Membres d’un projet et leurs rôles' },
      { name: 'Tâches' },
      { name: 'Tableau de bord' },
    ],
    paths,
    components: {
      securitySchemes: {
        [AUTH_COOKIE_NAME]: {
          type: 'apiKey',
          in: 'cookie',
          name: AUTH_COOKIE_NAME,
          description: 'Posé par POST /auth/login et POST /auth/register.',
        },
      },
      schemas: buildComponentSchemas(),
    },
  };
}
