import { focusManager, QueryObserver, type QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../../../src/api/client';
import { queryKeys } from '../../../src/api/queryKeys';
import { useAuth } from '../../../src/features/auth/authContext';
import { jsonResponse } from '../../utils';
import { alice, apiError, bob, mockApi, renderApp, session, unauthorized } from './helpers';

const emptyTasks = () => jsonResponse({ items: [], total: 0, page: 1, pageSize: 20 });
const location = () => screen.getByTestId('location').textContent;
const loginHeading = () => screen.findByRole('heading', { level: 1, name: 'Connexion' });
const tasksHeading = () => screen.findByRole('heading', { level: 1, name: 'Tâches' });
const mainNav = () => screen.queryByRole('navigation', { name: 'Navigation principale' });

/** Une page lit des données de l'API (indépendant du contenu réel des pages). */
const readTasks = (queryClient: QueryClient) =>
  act(async () => {
    await queryClient
      .fetchQuery({ queryKey: queryKeys.tasks.all, queryFn: () => apiFetch('/tasks') })
      .catch(() => {});
  });

async function logIn() {
  await userEvent.type(screen.getByLabelText(/Adresse e-mail/), alice.email);
  await userEvent.type(screen.getByLabelText(/Mot de passe/), 'Password123');
  await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
}

afterEach(() => {
  focusManager.setFocused(undefined);
});

describe('UT-FRONT-AUTH : accès aux pages', () => {
  it('UT-FRONT-AUTH-07 : attend la vérification de la session avant d’afficher ou de rediriger', () => {
    mockApi({});
    renderApp('/tasks');

    expect(screen.getByText('Vérification de la session…')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(location()).toBe('/tasks');
  });

  it('UT-FRONT-AUTH-08 : non connecté → /login, puis retour à la page demandée', async () => {
    const { sent } = mockApi({
      'GET /api/auth/me': unauthorized,
      'POST /api/auth/login': () => jsonResponse(session(alice)),
      'GET /api/tasks': emptyTasks,
    });
    const { queryClient } = renderApp('/tasks?status=DONE&q=rapport');

    await loginHeading();
    expect(location()).toBe('/login');
    expect(queryClient.getQueryData(queryKeys.me)).toBeNull();
    expect(sent('GET /api/tasks')).toHaveLength(0);
    // Une première visite n'est pas une session expirée.
    expect(screen.queryByText(/Votre session est terminée/)).not.toBeInTheDocument();

    await logIn();
    await tasksHeading();
    expect(location()).toBe('/tasks?status=DONE&q=rapport');
    expect(queryClient.getQueryData(queryKeys.me)).toEqual({ user: alice });
  });

  it('UT-FRONT-AUTH-09 : la page demandée est conservée en passant par l’inscription', async () => {
    mockApi({
      'GET /api/auth/me': unauthorized,
      'POST /api/auth/login': () => jsonResponse(session(alice)),
      'GET /api/tasks': emptyTasks,
    });
    renderApp('/tasks');

    await loginHeading();
    await userEvent.click(screen.getByRole('link', { name: 'Créer un compte' }));
    await screen.findByRole('heading', { level: 1, name: 'Inscription' });
    await userEvent.click(screen.getByRole('link', { name: 'Se connecter' }));
    await loginHeading();
    await logIn();

    await tasksHeading();
  });

  it.each(['/login', '/register'])(
    'UT-FRONT-AUTH-10 : déjà connecté, %s redirige vers l’accueil',
    async (route) => {
      mockApi({ 'GET /api/auth/me': () => jsonResponse(session(alice)) });
      renderApp(route);

      await waitFor(() => expect(location()).toBe('/'));
    },
  );

  it.each([
    ['réseau coupé', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['erreur 500', () => apiError(500, 'INTERNAL_ERROR', 'x')],
  ])('UT-FRONT-AUTH-11 : %s → erreur et bouton Réessayer, sans redirection', async (_l, down) => {
    const { routes } = mockApi({ 'GET /api/auth/me': down, 'GET /api/tasks': emptyTasks });
    renderApp('/tasks');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Impossible de vérifier votre session.');
    expect(location()).toBe('/tasks');

    routes['GET /api/auth/me'] = () => jsonResponse(session(alice));
    await userEvent.click(within(alert).getByRole('button', { name: 'Réessayer' }));
    await tasksHeading();
  });

  it('UT-FRONT-AUTH-12 : useAuth hors de <AuthProvider> lève une erreur explicite', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Orphan = () => {
      useAuth();
      return null;
    };
    expect(() => render(<Orphan />)).toThrow('useAuth doit être utilisé dans un <AuthProvider>');
  });
});

describe('UT-FRONT-AUTH : fin de session', () => {
  it('UT-FRONT-AUTH-13 : session expirée pendant l’utilisation → /login puis retour à la page', async () => {
    const { routes } = mockApi({
      'GET /api/auth/me': () => jsonResponse(session(alice)),
      'POST /api/auth/login': () => jsonResponse(session(alice)),
      'GET /api/tasks': emptyTasks,
    });
    const { queryClient } = renderApp('/tasks');
    await tasksHeading();
    act(() => queryClient.setQueryData(queryKeys.dashboard, { secret: true }));

    routes['GET /api/auth/me'] = unauthorized;
    routes['GET /api/tasks'] = unauthorized;
    await readTasks(queryClient);

    await loginHeading();
    expect(screen.getAllByText(/Votre session est terminée/)).toHaveLength(1);
    expect(mainNav()).not.toBeInTheDocument();
    expect(queryClient.getQueryData(queryKeys.dashboard)).toBeUndefined();

    routes['GET /api/tasks'] = emptyTasks;
    await logIn();
    await tasksHeading();
  });

  it('UT-FRONT-AUTH-14 : un 401 alors que la session est encore valide ne déconnecte pas', async () => {
    const { sent } = mockApi({
      'GET /api/auth/me': () => jsonResponse(session(alice)),
      'GET /api/tasks': unauthorized,
    });
    const { queryClient } = renderApp('/tasks');
    await tasksHeading();
    const checks = sent('GET /api/auth/me').length;
    await readTasks(queryClient);

    await waitFor(() => expect(sent('GET /api/auth/me').length).toBeGreaterThan(checks));
    await tasksHeading();
    expect(location()).toBe('/tasks');
  });

  it('UT-FRONT-AUTH-39 : l’expiration est détectée même si une page lit queryKeys.me à sa façon', async () => {
    const { routes } = mockApi({
      'GET /api/auth/me': () => jsonResponse(session(alice)),
      'GET /api/tasks': emptyTasks,
    });
    const { queryClient } = renderApp('/tasks');
    await tasksHeading();
    const other = new QueryObserver(queryClient, {
      queryKey: queryKeys.me,
      queryFn: () => Promise.reject(new Error('autre queryFn')),
      staleTime: Infinity,
    });
    const stop = other.subscribe(() => {});

    routes['GET /api/auth/me'] = unauthorized;
    routes['GET /api/tasks'] = unauthorized;
    await readTasks(queryClient);

    await loginHeading();
    stop();
  });

  it('UT-FRONT-AUTH-15 : la déconnexion vide le cache et la connexion suivante repart de l’accueil', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(session(alice)),
      'POST /api/auth/logout': () => new Response(null, { status: 204 }),
      'POST /api/auth/login': () => jsonResponse(session(bob)),
      'GET /api/tasks': emptyTasks,
    });
    const { queryClient } = renderApp('/tasks');
    await tasksHeading();

    await userEvent.click(screen.getByRole('button', { name: 'Déconnexion' }));

    await loginHeading();
    expect(screen.getByText('Déconnexion réussie')).toBeInTheDocument();
    expect(queryClient.getQueryData(queryKeys.me)).toBeNull();
    expect(queryClient.getQueryCache().findAll({ queryKey: queryKeys.tasks.all })).toEqual([]);

    await logIn();
    await waitFor(() => expect(location()).toBe('/'));
    expect(screen.getByRole('link', { name: /Bob Durand/ })).toBeInTheDocument();
  });

  it('UT-FRONT-AUTH-16 : si la déconnexion échoue, l’utilisateur reste connecté et en est informé', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(session(alice)),
      'POST /api/auth/logout': () => Promise.reject(new TypeError('Failed to fetch')),
      'GET /api/tasks': emptyTasks,
    });
    renderApp('/tasks');
    await tasksHeading();

    await userEvent.click(screen.getByRole('button', { name: 'Déconnexion' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La déconnexion a échoué');
    expect(location()).toBe('/tasks');
    expect(mainNav()).toBeInTheDocument();
  });

  it('UT-FRONT-AUTH-17 : la connexion vide les données laissées en cache', async () => {
    mockApi({
      'GET /api/auth/me': unauthorized,
      'POST /api/auth/login': () => jsonResponse(session(alice)),
    });
    const { queryClient } = renderApp('/login');
    await loginHeading();
    act(() => queryClient.setQueryData(queryKeys.projects.detail('p1'), { name: 'Secret' }));

    await logIn();

    await waitFor(() => expect(location()).toBe('/'));
    expect(queryClient.getQueryData(queryKeys.projects.detail('p1'))).toBeUndefined();
  });

  it('UT-FRONT-AUTH-18 : autre compte connecté dans un autre onglet → données remplacées au retour', async () => {
    const { routes } = mockApi({
      'GET /api/auth/me': () => jsonResponse(session(alice)),
      'GET /api/tasks': emptyTasks,
    });
    const { queryClient } = renderApp('/tasks');
    await tasksHeading();
    act(() => queryClient.setQueryData(queryKeys.dashboard, { owner: 'alice' }));

    routes['GET /api/auth/me'] = () => jsonResponse(session(bob));
    act(() => focusManager.setFocused(true));

    expect(await screen.findByRole('link', { name: /Bob Durand/ })).toBeInTheDocument();
    expect(queryClient.getQueryData(queryKeys.dashboard)).toBeUndefined();
    expect(location()).toBe('/tasks');
  });
});

describe('UT-FRONT-AUTH : barre de navigation', () => {
  it('UT-FRONT-AUTH-19 : masquée si non connecté, y compris le bouton de menu', async () => {
    mockApi({ 'GET /api/auth/me': unauthorized });
    renderApp('/login');

    await loginHeading();
    expect(mainNav()).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ouvrir le menu' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Déconnexion' })).not.toBeInTheDocument();
  });

  it('UT-FRONT-AUTH-20 : le menu mobile propose aussi le profil et la déconnexion', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(session(alice)),
      'POST /api/auth/logout': () => new Response(null, { status: 204 }),
    });
    renderApp('/tasks');
    await userEvent.click(await screen.findByRole('button', { name: 'Ouvrir le menu' }));
    const menu = screen.getByRole('navigation', { name: 'Navigation mobile' });

    await userEvent.click(within(menu).getByRole('link', { name: /Mon profil.*Alice Martin/ }));
    expect(location()).toBe('/profile');
    expect(menu).not.toBeInTheDocument(); // le menu se referme après navigation

    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    await userEvent.click(
      within(screen.getByRole('navigation', { name: 'Navigation mobile' })).getByRole('button', {
        name: 'Déconnexion',
      }),
    );
    await loginHeading();
  });
});
