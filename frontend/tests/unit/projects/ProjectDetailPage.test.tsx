import type { ProjectDetailDto, TaskDto } from '@taskflow/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '../../../src/features/auth/AuthProvider';
import ProjectDetailPage from '../../../src/features/projects/ProjectDetailPage';
import { jsonResponse, renderWithProviders } from '../../utils';
import { alice, apiError, bob, makeDetail, makeTask, mockApi, noContent } from './helpers';

type ApiRoutes = Parameters<typeof mockApi>[0];

/** API d'un projet p1, vue par `me` (null : /auth/me échoue). */
function mockProject(
  options: {
    project?: () => ProjectDetailDto;
    tasks?: TaskDto[];
    total?: number;
    me?: { userId: string } | null;
    routes?: ApiRoutes;
  } = {},
) {
  const { project = () => makeDetail(), tasks = [], total = tasks.length, me = alice } = options;
  return mockApi({
    'GET /api/projects/p1': () => jsonResponse(project()),
    'GET /api/tasks': (url) =>
      jsonResponse({
        items: tasks,
        total,
        page: Number(url.searchParams.get('page')),
        pageSize: 20,
      }),
    ...(me ? { 'GET /api/auth/me': () => jsonResponse({ user: { id: me.userId } }) } : {}),
    ...options.routes,
  });
}

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{pathname + search}</output>;
}

function renderPage(route = '/projects/p1') {
  return renderWithProviders(
    <AuthProvider>
      <Routes>
        <Route path="/projects" element={<h1>Liste</h1>} />
        <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
      </Routes>
      <LocationProbe />
    </AuthProvider>,
    { route },
  );
}

const MEMBERS_TAB = '/projects/p1?onglet=membres';
const memberRow = (name: string) => screen.findByRole('listitem', { name });
const dialogButton = (name: string) =>
  within(screen.getByRole('dialog')).getByRole('button', { name });

describe('UT-FRONT-PROJ : page Détail d’un projet', () => {
  it('UT-FRONT-PROJ-06 : affiche les informations et charge les tâches du projet', async () => {
    const api = mockProject({ tasks: [makeTask()] });
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Site vitrine' })).toBeVisible();
    expect(screen.getByText('Refonte du site')).toBeInTheDocument();
    expect(screen.getByText('Fin : 3 janv. 2027')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Tâches (3)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await screen.findByTestId('task-item')).toHaveTextContent('Maquettes');
    expect(api.calls('GET', '/api/tasks')[0]).toBe('?projectId=p1&page=1&pageSize=20');
    expect(screen.getByRole('link', { name: 'Filtrer dans la page Tâches' })).toHaveAttribute(
      'href',
      '/tasks?projectId=p1',
    );
  });

  it('UT-FRONT-PROJ-07 : 404 → « Projet introuvable », sans nouvelle tentative', async () => {
    const api = mockApi({});
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Projet introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour aux projets' })).toHaveAttribute(
      'href',
      '/projects',
    );
    expect(api.calls('GET', '/api/projects/p1')).toHaveLength(1);
  });

  it('UT-FRONT-PROJ-08 : un MEMBER ne voit ni modification, ni suppression, ni gestion des membres', async () => {
    mockProject({ project: () => makeDetail({ myRole: 'MEMBER' }), me: bob });
    renderPage(MEMBERS_TAB);

    const row = await memberRow('Alice Martin');
    expect(within(row).getByText('Administrateur')).toBeInTheDocument();
    for (const name of [/Modifier le projet/, /Supprimer le projet/, /Retirer/, /Ajouter/]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('UT-FRONT-PROJ-09 : les onglets s’utilisent au clavier et sont gardés dans l’URL', async () => {
    mockProject();
    renderPage();
    const tasksTab = await screen.findByRole('tab', { name: /Tâches/ });
    const membersTab = screen.getByRole('tab', { name: 'Membres (2)' });
    tasksTab.focus();

    await userEvent.keyboard('{ArrowRight}');
    expect(membersTab).toHaveFocus();
    expect(membersTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('location')).toHaveTextContent('/projects/p1?onglet=membres');
    expect(screen.getByRole('tabpanel', { name: 'Membres (2)' })).toBeVisible();

    await userEvent.keyboard('{Home}');
    expect(tasksTab).toHaveFocus();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/projects\/p1$/);
  });

  it('UT-FRONT-PROJ-10 : modification : formulaire pré-rempli, PATCH, page à jour', async () => {
    let project = makeDetail();
    const api = mockProject({
      project: () => project,
      routes: {
        'PATCH /api/projects/p1': () => {
          project = makeDetail({ name: 'Site v2', endDate: null });
          return jsonResponse(project);
        },
      },
    });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier le projet' }));
    const dialog = screen.getByRole('dialog', { name: 'Modifier le projet' });
    const name = within(dialog).getByLabelText(/Nom/);
    expect(name).toHaveValue('Site vitrine');
    expect(within(dialog).getByLabelText('Date de fin')).toHaveValue('2027-01-03');

    await userEvent.clear(name);
    await userEvent.type(name, 'Site v2');
    await userEvent.clear(within(dialog).getByLabelText('Date de fin'));
    await userEvent.click(dialogButton('Enregistrer'));

    expect(await screen.findByRole('heading', { level: 1, name: 'Site v2' })).toBeInTheDocument();
    expect(api.calls('PATCH', '/api/projects/p1')).toEqual([
      { name: 'Site v2', description: 'Refonte du site', endDate: null },
    ]);
  });

  it('UT-FRONT-PROJ-11 : suppression : la confirmation annonce les tâches, puis retour à la liste', async () => {
    const api = mockProject({ routes: { 'DELETE /api/projects/p1': noContent } });
    renderPage();
    const open = await screen.findByRole('button', { name: 'Supprimer le projet' });

    await userEvent.click(open);
    expect(screen.getByRole('dialog')).toHaveTextContent('« Site vitrine » et ses 3 tâches');
    await userEvent.click(dialogButton('Annuler'));
    expect(api.calls('DELETE', '/api/projects/p1')).toHaveLength(0);

    await userEvent.click(open);
    await userEvent.click(dialogButton('Supprimer définitivement'));
    expect(await screen.findByRole('heading', { name: 'Liste' })).toBeInTheDocument();
    expect(screen.getByText('Projet « Site vitrine » supprimé')).toBeInTheDocument();
    // Le projet supprimé n'est pas rechargé (il répondrait 404)
    expect(api.calls('GET', '/api/projects/p1')).toHaveLength(1);
  });

  it('UT-FRONT-PROJ-12 : ajout rapide d’une tâche : titre obligatoire, puis POST avec projectId', async () => {
    const api = mockProject({
      routes: { 'POST /api/tasks': () => jsonResponse(makeTask(), 201) },
    });
    renderPage();
    const form = await screen.findByRole('form', { name: 'Ajouter une tâche au projet' });
    const add = within(form).getByRole('button', { name: 'Ajouter' });

    await userEvent.click(add);
    expect(within(form).getByRole('alert')).toHaveTextContent('Le titre est obligatoire');

    await userEvent.type(within(form).getByLabelText(/Nouvelle tâche/), 'Maquettes');
    await userEvent.click(add);
    expect(await screen.findByText('Tâche créée')).toBeInTheDocument();
    expect(api.calls('POST', '/api/tasks')).toEqual([{ title: 'Maquettes', projectId: 'p1' }]);
    // Les compteurs du projet sont rechargés
    await waitFor(() => expect(api.calls('GET', '/api/projects/p1')).toHaveLength(2));
  });

  it('UT-FRONT-PROJ-13 : plus de 20 tâches → pagination', async () => {
    const api = mockProject({ tasks: [makeTask()], total: 21 });
    renderPage();
    expect(await screen.findByText('Page 1 sur 2')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(await screen.findByText('Page 2 sur 2')).toBeInTheDocument();
    expect(api.calls('GET', '/api/tasks')).toContain('?projectId=p1&page=2&pageSize=20');
  });
});

describe('UT-FRONT-MEMB : onglet Membres', () => {
  it('UT-FRONT-MEMB-01 : ajout : e-mail vérifié côté client, puis POST et champ vidé', async () => {
    const api = mockProject({
      routes: {
        'POST /api/projects/p1/members': () => jsonResponse({ ...bob, name: 'Chloé' }, 201),
      },
    });
    renderPage(MEMBERS_TAB);
    const form = await screen.findByRole('form', { name: 'Ajouter un membre' });
    const email = within(form).getByLabelText(/Adresse e-mail/);
    const add = within(form).getByRole('button', { name: 'Ajouter' });

    await userEvent.type(email, 'pas-un-email');
    await userEvent.click(add);
    expect(within(form).getByRole('alert')).toHaveTextContent("Format d'adresse e-mail invalide");
    expect(api.calls('POST', '/api/projects/p1/members')).toEqual([]);

    await userEvent.clear(email);
    await userEvent.type(email, 'Chloe@taskflow.dev');
    await userEvent.selectOptions(within(form).getByLabelText('Rôle'), 'ADMIN');
    await userEvent.click(add);
    expect(await screen.findByText('Chloé a rejoint le projet')).toBeInTheDocument();
    expect(api.calls('POST', '/api/projects/p1/members')).toEqual([
      { email: 'chloe@taskflow.dev', role: 'ADMIN' },
    ]);
    expect(email).toHaveValue('');
  });

  it.each([
    [404, 'NOT_FOUND', 'Aucun utilisateur n’a cette adresse e-mail'],
    [409, 'CONFLICT', 'Cet utilisateur est déjà membre du projet'],
  ])('UT-FRONT-MEMB-02 : ajout refusé (%i) → message sous l’e-mail', async (status, code, msg) => {
    mockProject({
      routes: { 'POST /api/projects/p1/members': () => apiError(status, code, msg, 'email') },
    });
    renderPage(MEMBERS_TAB);
    const form = await screen.findByRole('form', { name: 'Ajouter un membre' });
    await userEvent.type(within(form).getByLabelText(/Adresse e-mail/), 'x@taskflow.dev');
    await userEvent.click(within(form).getByRole('button', { name: 'Ajouter' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent(msg);
    expect(within(form).getByLabelText(/Adresse e-mail/)).toHaveValue('x@taskflow.dev');
  });

  it('UT-FRONT-MEMB-03 : changement de rôle d’un membre (PATCH) sans confirmation', async () => {
    let role: 'ADMIN' | 'MEMBER' = 'MEMBER';
    const api = mockProject({
      project: () => makeDetail({ members: [alice, { ...bob, role }] }),
      routes: {
        'PATCH /api/projects/p1/members/bob': () => {
          role = 'ADMIN';
          return jsonResponse({ ...bob, role });
        },
      },
    });
    renderPage(MEMBERS_TAB);
    const select = await screen.findByLabelText('Rôle de Bob Durand');
    await userEvent.selectOptions(select, 'ADMIN');
    expect(await screen.findByText('Bob Durand : administrateur')).toBeInTheDocument();
    expect(select).toHaveValue('ADMIN');
    expect(api.calls('PATCH', '/api/projects/p1/members/bob')).toEqual([{ role: 'ADMIN' }]);
  });

  it('UT-FRONT-MEMB-04 : abandonner son propre rôle demande confirmation ; 409 → message affiché', async () => {
    const message = 'Le projet doit garder au moins un administrateur.';
    const api = mockProject({
      routes: {
        'PATCH /api/projects/p1/members/alice': () => apiError(409, 'CONFLICT', message),
      },
    });
    renderPage(MEMBERS_TAB);
    await screen.findByText('(vous)');
    const select = screen.getByLabelText('Rôle de Alice Martin');

    await userEvent.selectOptions(select, 'MEMBER');
    expect(api.calls('PATCH', '/api/projects/p1/members/alice')).toEqual([]);
    await userEvent.click(dialogButton('Devenir simple membre'));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(select).toHaveValue('ADMIN');
  });

  it('UT-FRONT-MEMB-05 : retrait d’un membre après confirmation', async () => {
    let members = [alice, bob];
    const api = mockProject({
      project: () => makeDetail({ members }),
      routes: {
        'DELETE /api/projects/p1/members/bob': () => {
          members = [alice];
          return noContent();
        },
      },
    });
    renderPage(MEMBERS_TAB);
    await userEvent.click(await screen.findByRole('button', { name: 'Retirer Bob Durand' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('n’auront plus de responsable');
    await userEvent.click(dialogButton('Retirer'));

    expect(await screen.findByText('Bob Durand ne fait plus partie du projet')).toBeInTheDocument();
    expect(screen.queryByRole('listitem', { name: 'Bob Durand' })).not.toBeInTheDocument();
    expect(api.calls('DELETE', '/api/projects/p1/members/bob')).toHaveLength(1);
  });

  it('UT-FRONT-MEMB-06 : quitter le projet → retour à la liste, sans recharger le projet', async () => {
    const api = mockProject({
      project: () => makeDetail({ myRole: 'MEMBER' }),
      me: bob,
      routes: { 'DELETE /api/projects/p1/members/bob': noContent },
    });
    renderPage(MEMBERS_TAB);
    await userEvent.click(await screen.findByRole('button', { name: 'Quitter le projet' }));
    await userEvent.click(dialogButton('Quitter'));

    expect(await screen.findByRole('heading', { name: 'Liste' })).toBeInTheDocument();
    expect(screen.getByText('Vous avez quitté le projet « Site vitrine »')).toBeInTheDocument();
    expect(api.calls('GET', '/api/projects/p1')).toHaveLength(1);
  });

  it('UT-FRONT-MEMB-07 : dernier administrateur : quitter est refusé (409) et expliqué dans la page', async () => {
    const message = 'Le projet doit garder au moins un administrateur.';
    mockProject({
      routes: {
        'DELETE /api/projects/p1/members/alice': () => apiError(409, 'CONFLICT', message),
      },
    });
    renderPage(MEMBERS_TAB);
    await userEvent.click(await screen.findByRole('button', { name: 'Quitter le projet' }));
    await userEvent.click(dialogButton('Quitter'));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByTestId('location')).toHaveTextContent(MEMBERS_TAB);
  });

  it('UT-FRONT-MEMB-08 : utilisateur connecté inconnu → page utilisable, un seul appel à /auth/me', async () => {
    const api = mockProject({ me: null });
    renderPage(MEMBERS_TAB);
    expect(await screen.findByRole('button', { name: 'Retirer Bob Durand' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Quitter le projet' })).not.toBeInTheDocument();

    // Changer d'onglet et revenir ne relance pas l'appel en échec
    await userEvent.click(screen.getByRole('tab', { name: /Tâches/ }));
    await userEvent.click(screen.getByRole('tab', { name: /Membres/ }));
    await memberRow('Alice Martin');
    expect(api.calls('GET', '/api/auth/me')).toHaveLength(1);
  });
});
