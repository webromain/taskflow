import type { DashboardDto, TaskDto } from '@taskflow/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { dueSoonTasksUrl } from '../../src/features/dashboard/taskLinks';
import TasksPage from '../../src/features/tasks/TasksPage';
import HomePage from '../../src/pages/HomePage';
import { jsonResponse, renderWithProviders } from '../utils';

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

const makeDashboard = (overrides: Partial<DashboardDto> = {}): DashboardDto => ({
  counts: { TODO: 0, IN_PROGRESS: 0, DONE: 0 },
  overdue: [],
  dueSoon: [],
  ...overrides,
});

const overdueTasks = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    makeTask({ id: `t${i}`, title: `Retard ${i + 1}`, dueDate: '2026-12-01', isOverdue: true }),
  );

const stubFetch = (impl: (input: string, init?: RequestInit) => Promise<Response>) => {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const serverError = () =>
  jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Erreur interne du serveur' } }, 500);

/** Simule une API avec une seule tâche : les compteurs suivent son statut, comme sur le serveur. */
function stubStatefulApi() {
  let task = makeTask();
  return stubFetch(async (input, init) => {
    if (init?.method === 'PATCH') {
      task = { ...task, ...(JSON.parse(String(init.body)) as Partial<TaskDto>) };
      return jsonResponse(task);
    }
    if (input === '/api/projects') return jsonResponse([]);
    if (input === '/api/dashboard') {
      const counts = { TODO: 0, IN_PROGRESS: 0, DONE: 0, [task.status]: 1 };
      return jsonResponse(makeDashboard({ counts }));
    }
    return jsonResponse({ items: [task], total: 1, page: 1, pageSize: 20 });
  });
}

describe('UT-DASH : tableau de bord', () => {
  it('UT-DASH-01 : affiche un indicateur de chargement', () => {
    stubFetch(() => new Promise(() => {}));
    renderWithProviders(<HomePage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Tableau de bord' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Chargement du tableau de bord…');
  });

  it('UT-DASH-02 : les trois compteurs mènent à la liste filtrée par statut', async () => {
    const fetchMock = stubFetch(async () =>
      jsonResponse(makeDashboard({ counts: { TODO: 4, IN_PROGRESS: 0, DONE: 12 } })),
    );
    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('link', { name: 'À faire 4' })).toHaveAttribute(
      'href',
      '/tasks?status=TODO',
    );
    expect(screen.getByRole('link', { name: 'En cours 0' })).toHaveAttribute(
      'href',
      '/tasks?status=IN_PROGRESS',
    );
    expect(screen.getByRole('link', { name: 'Terminées 12' })).toHaveAttribute(
      'href',
      '/tasks?status=DONE',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/dashboard');
  });

  it('UT-DASH-03 : chaque tâche apparaît dans sa section avec projet, échéance, priorité et statut', async () => {
    stubFetch(async () =>
      jsonResponse(
        makeDashboard({
          overdue: [
            makeTask({
              title: 'Corriger la maquette',
              dueDate: '2026-12-01',
              isOverdue: true,
              priority: 'HIGH',
              status: 'IN_PROGRESS',
              project: { id: 'p1', name: 'Site vitrine' },
            }),
          ],
          dueSoon: [makeTask({ id: 't2', title: 'Préparer la démo', dueDate: '2026-12-24' })],
        }),
      ),
    );
    renderWithProviders(<HomePage />);

    const overdue = within(await screen.findByRole('region', { name: 'En retard' }));
    expect(overdue.getAllByRole('listitem')).toHaveLength(1);
    expect(overdue.getByRole('heading', { name: 'Corriger la maquette' })).toBeInTheDocument();
    expect(overdue.getByText('Échéance : 1 déc. 2026')).toBeInTheDocument();
    expect(overdue.getByText('Priorité élevée')).toBeInTheDocument();
    expect(overdue.getByText('En cours')).toBeInTheDocument();
    expect(overdue.getByRole('link', { name: 'Site vitrine' })).toHaveAttribute(
      'href',
      '/projects/p1',
    );

    const dueSoon = within(screen.getByRole('region', { name: 'Échéances proches' }));
    expect(dueSoon.getAllByRole('listitem')).toHaveLength(1);
    expect(dueSoon.getByRole('heading', { name: 'Préparer la démo' })).toBeInTheDocument();
    expect(dueSoon.getByText('Échéance : 24 déc. 2026')).toBeInTheDocument();
    expect(dueSoon.getByText('Sans projet')).toBeInTheDocument();
  });

  it('UT-DASH-04 : rien en retard ni à venir → messages positifs, sans lien « Tout voir »', async () => {
    stubFetch(async () => jsonResponse(makeDashboard()));
    renderWithProviders(<HomePage />);

    expect(await screen.findByText('Aucune tâche en retard')).toBeInTheDocument();
    expect(screen.getByText('Rien d’urgent')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Tout voir/ })).not.toBeInTheDocument();
  });

  it('UT-DASH-05 : au plus 5 tâches par section, avec le total et le lien « Tout voir »', async () => {
    stubFetch(async () => jsonResponse(makeDashboard({ overdue: overdueTasks(6) })));
    renderWithProviders(<HomePage />);

    const section = within(await screen.findByRole('region', { name: 'En retard' }));
    expect(section.getAllByRole('listitem')).toHaveLength(5);
    expect(section.getByText('5 tâches affichées sur 6')).toBeInTheDocument();
    expect(section.getByRole('link', { name: 'Tout voir : En retard' })).toHaveAttribute(
      'href',
      '/tasks?overdue=true&sort=dueDate',
    );
  });

  it('UT-DASH-06 : exactement 5 tâches → toutes affichées, sans mention du total', async () => {
    stubFetch(async () => jsonResponse(makeDashboard({ overdue: overdueTasks(5) })));
    renderWithProviders(<HomePage />);

    const section = within(await screen.findByRole('region', { name: 'En retard' }));
    expect(section.getAllByRole('listitem')).toHaveLength(5);
    expect(section.queryByText(/affichées sur/)).not.toBeInTheDocument();
  });

  it('UT-DASH-07 : le lien des échéances proches couvre aujourd’hui à J+3 (date UTC)', () => {
    expect(dueSoonTasksUrl(new Date('2026-12-30T23:59:59.000Z'))).toBe(
      '/tasks?dueFrom=2026-12-30&dueTo=2027-01-02&sort=dueDate',
    );
  });

  it('UT-DASH-08 : erreur de chargement → message lisible, puis « Réessayer » affiche les données', async () => {
    let failing = true;
    stubFetch(async () => (failing ? serverError() : jsonResponse(makeDashboard())));
    renderWithProviders(<HomePage />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Impossible de charger le tableau de bord.');
    expect(alert).toHaveTextContent('Erreur interne du serveur');
    expect(screen.queryByRole('region', { name: 'En retard' })).not.toBeInTheDocument();

    failing = false;
    await userEvent.click(within(alert).getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('link', { name: 'À faire 0' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('UT-DASH-09 : session absente (401) → le message invite à se connecter', async () => {
    stubFetch(async () => jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'x' } }, 401));
    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('pas connecté');
  });

  it('UT-DASH-10 : une tâche modifiée actualise aussitôt les compteurs affichés', async () => {
    stubStatefulApi();
    // Les deux pages montées ensemble : seule l'invalidation peut déclencher l'actualisation.
    renderWithProviders(
      <>
        <HomePage />
        <TasksPage />
      </>,
    );
    expect(await screen.findByRole('link', { name: 'À faire 1' })).toBeInTheDocument();

    await userEvent.selectOptions(
      await screen.findByLabelText('Statut de « Écrire le rapport »'),
      'DONE',
    );

    expect(await screen.findByRole('link', { name: 'Terminées 1' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'À faire 0' })).toBeInTheDocument();
  });

  it('UT-DASH-11 : les compteurs sont à jour au retour sur la page, sans rechargement', async () => {
    stubStatefulApi();
    renderWithProviders(
      <>
        <Link to="/">Accueil</Link>
        <Link to="/tasks">Liste</Link>
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="/tasks" element={<TasksPage />} />
        </Routes>
      </>,
    );
    expect(await screen.findByRole('link', { name: 'À faire 1' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('link', { name: 'Liste' }));
    await userEvent.selectOptions(
      await screen.findByLabelText('Statut de « Écrire le rapport »'),
      'IN_PROGRESS',
    );
    await screen.findByText(/statut mis à jour/);
    await userEvent.click(screen.getByRole('link', { name: 'Accueil' }));

    expect(await screen.findByRole('link', { name: 'En cours 1' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'À faire 0' })).toBeInTheDocument();
  });

  it('UT-DASH-12 : une actualisation qui échoue garde les derniers indicateurs et le signale', async () => {
    let failing = false;
    stubFetch(async () => {
      if (failing) return serverError();
      return jsonResponse(makeDashboard({ counts: { TODO: 2, IN_PROGRESS: 0, DONE: 0 } }));
    });
    renderWithProviders(
      <>
        <Link to="/">Accueil</Link>
        <Link to="/ailleurs">Ailleurs</Link>
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="/ailleurs" element={null} />
        </Routes>
      </>,
    );
    await screen.findByRole('link', { name: 'À faire 2' });

    await userEvent.click(screen.getByRole('link', { name: 'Ailleurs' }));
    failing = true;
    await userEvent.click(screen.getByRole('link', { name: 'Accueil' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Impossible d’actualiser le tableau de bord',
      ),
    );
    expect(screen.getByRole('link', { name: 'À faire 2' })).toBeInTheDocument();
  });
});
