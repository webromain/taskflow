import type { TaskDto } from '@taskflow/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import TasksPage from '../../../src/features/tasks/TasksPage';
import { jsonResponse, renderWithProviders } from '../../utils';

const alice = { id: 'u1', name: 'Alice Martin', email: 'alice@taskflow.dev' };

function makeTask(overrides: Partial<TaskDto> = {}): TaskDto {
  return {
    id: 't1',
    title: 'Écrire le rapport',
    description: null,
    priority: 'NORMAL',
    status: 'TODO',
    dueDate: null,
    isOverdue: false,
    isDueSoon: false,
    project: null,
    creator: alice,
    assignee: null,
    canEdit: true,
    canDelete: true,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

const page = (items: TaskDto[], total = items.length) => ({ items, total, page: 1, pageSize: 20 });

type Handler = (url: URL, init: RequestInit) => Response | Promise<Response>;

/** Simule l'API : GET /api/tasks renvoie `list`, les autres appels passent par `handler`. */
function mockApi(list: () => ReturnType<typeof page>, handler: Handler = () => jsonResponse({})) {
  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, 'http://localhost');
    if ((init.method ?? 'GET') === 'GET' && url.pathname === '/api/projects')
      return jsonResponse([]);
    if ((init.method ?? 'GET') === 'GET' && url.pathname === '/api/tasks')
      return jsonResponse(list());
    return handler(url, init);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Appels GET /api/tasks effectués (query string). */
const listCalls = (fetchMock: ReturnType<typeof mockApi>) =>
  fetchMock.mock.calls
    .filter(
      ([input, init]) =>
        (init?.method ?? 'GET') === 'GET' &&
        new URL(input, 'http://localhost').pathname === '/api/tasks',
    )
    .map(([input]) => new URL(input, 'http://localhost').search);

function LocationProbe() {
  return <output data-testid="location">{useLocation().search}</output>;
}

function renderPage(route = '/tasks') {
  return renderWithProviders(
    <Routes>
      <Route
        path="/tasks"
        element={
          <>
            <TasksPage />
            <LocationProbe />
          </>
        }
      />
    </Routes>,
    { route },
  );
}

describe('UT-FRONT-TASKS : page Tâches', () => {
  it('UT-FRONT-TASKS-01 : affiche les tâches avec leurs badges et le nombre total', async () => {
    mockApi(() =>
      page([
        makeTask({
          title: 'Tâche en retard',
          isOverdue: true,
          dueDate: '2026-12-01',
          priority: 'HIGH',
        }),
        makeTask({ id: 't2', title: 'Tâche terminée', status: 'DONE', assignee: alice }),
      ]),
    );
    renderPage();

    const items = await screen.findAllByTestId('task-item');
    expect(items).toHaveLength(2);
    expect(screen.getByText('2 tâches')).toBeInTheDocument();
    expect(within(items[0]!).getByText('En retard')).toBeInTheDocument();
    expect(within(items[0]!).getByText('Priorité élevée')).toBeInTheDocument();
    expect(within(items[0]!).getByText('Échéance : 1 déc. 2026')).toBeInTheDocument();
    expect(within(items[1]!).getByText('Responsable : Alice Martin')).toBeInTheDocument();
  });

  it('UT-FRONT-TASKS-02 : liste vide sans filtre → invitation à créer une tâche', async () => {
    mockApi(() => page([]));
    renderPage();

    expect(await screen.findByText('Aucune tâche pour le moment')).toBeInTheDocument();
  });

  it('UT-FRONT-TASKS-03 : aucun résultat avec filtres → message dédié et réinitialisation', async () => {
    const fetchMock = mockApi(() => page([]));
    renderPage('/tasks?status=DONE&q=zzz');

    expect(await screen.findByText('Aucune tâche ne correspond à ces filtres')).toBeInTheDocument();
    expect(listCalls(fetchMock)[0]).toBe('?status=DONE&q=zzz&pageSize=20');

    await userEvent.click(screen.getAllByRole('button', { name: /Réinitialiser les filtres/ })[0]!);
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^$/));
  });

  it('UT-FRONT-TASKS-04 : erreur de chargement → message lisible et bouton Réessayer', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'x' } }, 401)),
    );
    renderPage();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Impossible de charger les tâches.');
    expect(alert).toHaveTextContent('pas connecté');
    expect(within(alert).getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });

  it('UT-FRONT-TASKS-05 : les filtres sont écrits dans l’URL et envoyés à l’API', async () => {
    const fetchMock = mockApi(() => page([makeTask()]));
    renderPage();
    await screen.findAllByTestId('task-item');

    await userEvent.selectOptions(screen.getByLabelText('Statut'), 'IN_PROGRESS');
    await userEvent.click(screen.getByLabelText('Seulement les tâches en retard'));

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('?status=IN_PROGRESS&overdue=true'),
    );
    await waitFor(() =>
      expect(listCalls(fetchMock)).toContain('?status=IN_PROGRESS&overdue=true&pageSize=20'),
    );
  });

  it('UT-FRONT-TASKS-06 : la recherche est appliquée après la saisie (anti-rebond)', async () => {
    const fetchMock = mockApi(() => page([makeTask()]));
    renderPage();
    await screen.findAllByTestId('task-item');

    await userEvent.type(screen.getByLabelText('Rechercher'), 'rapport');

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('?q=rapport'));
    // Une seule requête de recherche, pas une par lettre
    expect(listCalls(fetchMock).filter((qs) => qs.includes('q='))).toEqual([
      '?q=rapport&pageSize=20',
    ]);
  });

  it('UT-FRONT-TASKS-07 : création : validation côté client, puis POST et notification', async () => {
    const fetchMock = mockApi(
      () => page([]),
      (url, init) =>
        url.pathname === '/api/tasks' && init.method === 'POST'
          ? jsonResponse(makeTask({ title: 'Nouvelle' }), 201)
          : jsonResponse({}, 500),
    );
    renderPage();
    await screen.findByText('Aucune tâche pour le moment');

    await userEvent.click(screen.getAllByRole('button', { name: 'Nouvelle tâche' })[0]!);
    const dialog = screen.getByRole('dialog', { name: 'Nouvelle tâche' });

    // Titre vide : refusé sans appel à l'API
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer la tâche' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Le titre est obligatoire');
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);

    await userEvent.type(within(dialog).getByLabelText(/Titre/), 'Nouvelle');
    await userEvent.selectOptions(within(dialog).getByLabelText('Priorité'), 'HIGH');
    await userEvent.type(within(dialog).getByLabelText('Échéance'), '2026-12-24');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer la tâche' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('Tâche créée')).toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(post[1]!.body as string)).toEqual({
      title: 'Nouvelle',
      description: '',
      priority: 'HIGH',
      status: 'TODO',
      dueDate: '2026-12-24',
      projectId: null,
      assigneeId: null,
    });
  });

  it('UT-FRONT-TASKS-08 : les erreurs de validation du serveur s’affichent sous le champ', async () => {
    mockApi(
      () => page([]),
      () =>
        jsonResponse(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Données invalides',
              details: [{ field: 'title', message: 'Titre refusé par le serveur' }],
            },
          },
          400,
        ),
    );
    renderPage();
    await screen.findByText('Aucune tâche pour le moment');

    await userEvent.click(screen.getAllByRole('button', { name: 'Nouvelle tâche' })[0]!);
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Titre/), 'Valide côté client');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer la tâche' }));

    expect(await within(dialog).findByText('Titre refusé par le serveur')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Titre/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('UT-FRONT-TASKS-09 : modification : le formulaire est pré-rempli puis envoie un PATCH', async () => {
    const fetchMock = mockApi(
      () => page([makeTask({ description: 'Détails', priority: 'LOW', dueDate: '2026-12-31' })]),
      (url, init) => (init.method === 'PATCH' ? jsonResponse(makeTask()) : jsonResponse({}, 500)),
    );
    renderPage();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Modifier « Écrire le rapport »' }),
    );

    const dialog = screen.getByRole('dialog', { name: 'Modifier la tâche' });
    expect(within(dialog).getByLabelText(/Titre/)).toHaveValue('Écrire le rapport');
    expect(within(dialog).getByLabelText('Description')).toHaveValue('Détails');
    expect(within(dialog).getByLabelText('Priorité')).toHaveValue('LOW');
    expect(within(dialog).getByLabelText('Échéance')).toHaveValue('2026-12-31');

    await userEvent.clear(within(dialog).getByLabelText(/Titre/));
    await userEvent.type(within(dialog).getByLabelText(/Titre/), 'Rapport v2');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')!;
    expect(patch[0]).toBe('/api/tasks/t1');
    expect(JSON.parse(patch[1]!.body as string)).toMatchObject({ title: 'Rapport v2' });
  });

  it('UT-FRONT-TASKS-10 : changement de statut direct depuis la liste (PATCH status)', async () => {
    const fetchMock = mockApi(
      () => page([makeTask()]),
      () => jsonResponse(makeTask({ status: 'DONE' })),
    );
    renderPage();

    await userEvent.selectOptions(
      await screen.findByLabelText('Statut de « Écrire le rapport »'),
      'DONE',
    );

    await waitFor(() => {
      const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH');
      expect(JSON.parse(patch![1]!.body as string)).toEqual({ status: 'DONE' });
    });
    expect(
      await screen.findByText('« Écrire le rapport » : statut mis à jour'),
    ).toBeInTheDocument();
  });

  it('UT-FRONT-TASKS-11 : suppression avec confirmation ; Annuler n’envoie rien', async () => {
    const fetchMock = mockApi(
      () => page([makeTask()]),
      () => new Response(null, { status: 204 }),
    );
    renderPage();
    const deleteButton = await screen.findByRole('button', {
      name: 'Supprimer « Écrire le rapport »',
    });

    await userEvent.click(deleteButton);
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Annuler' }),
    );
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false);

    await userEvent.click(deleteButton);
    const dialog = screen.getByRole('dialog', { name: 'Supprimer la tâche ?' });
    expect(dialog).toHaveTextContent('« Écrire le rapport »');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const del = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE')!;
    expect(del[0]).toBe('/api/tasks/t1');
    expect(screen.getByText('Tâche supprimée')).toBeInTheDocument();
  });

  it('UT-FRONT-TASKS-12 : suppression refusée par le serveur (403) → notification d’erreur', async () => {
    mockApi(
      () => page([makeTask()]),
      () =>
        jsonResponse(
          { error: { code: 'FORBIDDEN', message: 'Vous ne pouvez pas supprimer cette tâche' } },
          403,
        ),
    );
    renderPage();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Supprimer « Écrire le rapport »' }),
    );
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Vous ne pouvez pas supprimer cette tâche',
    );
  });

  it('UT-FRONT-TASKS-13 : pagination : Suivant passe à la page 2 dans l’URL', async () => {
    mockApi(() => page([makeTask()], 45));
    renderPage();

    expect(await screen.findByText('Page 1 sur 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('?page=2'));
  });
});

describe('UT-FRONT-ASSIGN : projet, responsable et droits', () => {
  const site = {
    id: 'p1',
    name: 'Site vitrine',
    description: null,
    endDate: null,
    myRole: 'ADMIN' as const,
    memberCount: 2,
    taskCounts: { TODO: 0, IN_PROGRESS: 0, DONE: 0 },
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  };
  const member = (userId: string, name: string) => ({
    userId,
    name,
    email: `${userId}@taskflow.dev`,
    role: 'MEMBER' as const,
    joinedAt: '2026-12-01T10:00:00.000Z',
  });

  /** API avec un projet « Site vitrine » (Alice et Bob), et la liste de tâches donnée. */
  function mockProjectsApi(items: TaskDto[] = []) {
    const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
      const url = new URL(input, 'http://localhost');
      const method = init.method ?? 'GET';
      if (method === 'GET' && url.pathname === '/api/projects') return jsonResponse([site]);
      if (method === 'GET' && url.pathname === '/api/projects/p1')
        return jsonResponse({
          ...site,
          members: [member('u1', 'Alice Martin'), member('u2', 'Bob Durand')],
        });
      if (method === 'GET' && url.pathname === '/api/tasks') return jsonResponse(page(items));
      if (method === 'POST' && url.pathname === '/api/tasks')
        return jsonResponse(makeTask({ title: 'Nouvelle' }), 201);
      return jsonResponse({}, 500);
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('UT-FRONT-ASSIGN-01 : créer une tâche de projet attribuée à un membre', async () => {
    const fetchMock = mockProjectsApi();
    renderPage();
    await screen.findByText('Aucune tâche pour le moment');

    await userEvent.click(screen.getAllByRole('button', { name: 'Nouvelle tâche' })[0]!);
    const dialog = screen.getByRole('dialog', { name: 'Nouvelle tâche' });
    await userEvent.type(within(dialog).getByLabelText(/Titre/), 'Nouvelle');
    await userEvent.selectOptions(
      await within(dialog).findByRole('combobox', { name: /Projet/ }),
      await within(dialog).findByRole('option', { name: 'Site vitrine' }),
    );
    const assignee = within(dialog).getByRole('combobox', { name: 'Responsable' });
    await userEvent.selectOptions(
      assignee,
      await within(dialog).findByRole('option', { name: 'Bob Durand' }),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer la tâche' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(post[1]!.body as string)).toMatchObject({
      projectId: 'p1',
      assigneeId: 'u2',
    });
  });

  it('UT-FRONT-ASSIGN-02 : changer de projet efface le responsable choisi', async () => {
    mockProjectsApi();
    renderPage();
    await screen.findByText('Aucune tâche pour le moment');

    await userEvent.click(screen.getAllByRole('button', { name: 'Nouvelle tâche' })[0]!);
    const dialog = screen.getByRole('dialog', { name: 'Nouvelle tâche' });
    const project = await within(dialog).findByRole('combobox', { name: /Projet/ });
    await userEvent.selectOptions(
      project,
      await within(dialog).findByRole('option', { name: 'Site vitrine' }),
    );
    const assignee = within(dialog).getByRole('combobox', { name: 'Responsable' });
    await userEvent.selectOptions(
      assignee,
      await within(dialog).findByRole('option', { name: 'Alice Martin' }),
    );
    expect(assignee).toHaveValue('u1');

    await userEvent.selectOptions(project, '');
    expect(assignee).toHaveValue('');
    // Tâche personnelle : plus aucun membre du projet proposé
    expect(within(dialog).queryByRole('option', { name: 'Bob Durand' })).not.toBeInTheDocument();
  });

  it('UT-FRONT-ASSIGN-03 : filtrer par projet puis par un de ses membres', async () => {
    const fetchMock = mockProjectsApi([makeTask()]);
    renderPage();
    await screen.findByText('Écrire le rapport');

    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Projet' }),
      await screen.findByRole('option', { name: 'Site vitrine' }),
    );
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('?projectId=p1'));
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Responsable' }),
      await screen.findByRole('option', { name: 'Bob Durand' }),
    );

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('?projectId=p1&assigneeId=u2'),
    );
    expect(listCalls(fetchMock).at(-1)).toBe('?projectId=p1&assigneeId=u2&pageSize=20');
  });

  it('UT-FRONT-ASSIGN-04 : les actions interdites ne sont pas proposées', async () => {
    mockProjectsApi([
      makeTask({ id: 't1', title: 'Lecture seule', canEdit: false, canDelete: false }),
      makeTask({ id: 't2', title: 'Modifiable', canEdit: true, canDelete: false }),
    ]);
    renderPage();

    const readOnly = await screen.findByRole('listitem', { name: 'Lecture seule' });
    expect(within(readOnly).queryByRole('button')).not.toBeInTheDocument();
    expect(within(readOnly).queryByRole('combobox')).not.toBeInTheDocument();

    const editable = screen.getByRole('listitem', { name: 'Modifiable' });
    expect(within(editable).getByRole('button', { name: /Modifier/ })).toBeInTheDocument();
    expect(within(editable).getByRole('combobox')).toBeInTheDocument();
    expect(within(editable).queryByRole('button', { name: /Supprimer/ })).not.toBeInTheDocument();
  });
});
