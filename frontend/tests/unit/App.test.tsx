import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { jsonResponse } from '../utils';
import { alice, mockApi, renderApp, session, unauthorized } from './auth/helpers';

const asAlice = () => mockApi({ 'GET /api/auth/me': () => jsonResponse(session(alice)) });

describe('App - routage et navigation', () => {
  it.each([
    ['/', 'Tableau de bord'],
    ['/tasks', 'Tâches'],
    ['/projects', 'Projets'],
    ['/profile', /Mon profil/],
  ])(
    'UT-FRONT-APP-01 : connecté, la route %s est affichée et signalée dans la navigation',
    async (route, link) => {
      asAlice();
      renderApp(route);

      expect(await screen.findByRole('link', { name: link })).toHaveAttribute(
        'aria-current',
        'page',
      );
      expect(screen.getByTestId('location')).toHaveTextContent(route);
    },
  );

  it('UT-FRONT-APP-02 : sur /projects/:id, « Projets » est le seul lien surligné (barre et menu mobile)', async () => {
    asAlice();
    renderApp('/projects/abc');
    await userEvent.click(await screen.findByRole('button', { name: 'Ouvrir le menu' }));

    for (const name of ['Navigation principale', 'Navigation mobile']) {
      const links = within(screen.getByRole('navigation', { name })).getAllByRole('link');
      const active = links.filter((link) => link.getAttribute('aria-current') === 'page');
      expect(active.map((link) => link.textContent)).toEqual(['Projets']);
    }
  });

  it.each(['/', '/tasks', '/projects', '/projects/abc', '/profile'])(
    'UT-FRONT-APP-03 : non connecté, la route privée %s mène à la connexion',
    async (route) => {
      mockApi({ 'GET /api/auth/me': unauthorized });
      renderApp(route);

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Connexion' }),
      ).toBeInTheDocument();
    },
  );

  it.each([
    ['/login', 'Connexion'],
    ['/register', 'Inscription'],
  ])('UT-FRONT-APP-04 : non connecté, la route %s affiche la page « %s »', async (route, title) => {
    mockApi({ 'GET /api/auth/me': unauthorized });
    renderApp(route);

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  });

  it('UT-FRONT-APP-05 : affiche une page 404 pour une route inconnue, même sans session', async () => {
    mockApi({ 'GET /api/auth/me': unauthorized });
    renderApp('/route/inconnue');

    expect(screen.getByRole('heading', { name: 'Page introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/');
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/route/inconnue'),
    );
  });

  it('UT-FRONT-APP-06 : ouvre et ferme le menu mobile', async () => {
    const user = userEvent.setup();
    asAlice();
    renderApp('/tasks');

    const burger = await screen.findByRole('button', { name: 'Ouvrir le menu' });
    expect(burger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('navigation', { name: 'Navigation mobile' })).not.toBeInTheDocument();

    await user.click(burger);
    expect(screen.getByRole('navigation', { name: 'Navigation mobile' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fermer le menu' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Fermer le menu' }));
    expect(screen.queryByRole('navigation', { name: 'Navigation mobile' })).not.toBeInTheDocument();
  });
});
