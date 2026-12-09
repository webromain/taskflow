import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { renderWithProviders } from '../utils';

describe('App - routage et navigation', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => {})));
  });

  it("affiche la page d'accueil sur /", () => {
    renderWithProviders(<App />);

    expect(screen.getByRole('heading', { level: 1, name: /Bienvenue sur TaskFlow/ })).toBeInTheDocument();
  });

  it.each([
    ['/login', 'Connexion'],
    ['/register', 'Inscription'],
    ['/tasks', 'Tâches'],
    ['/projects', 'Projets'],
    ['/projects/abc', 'Détail du projet'],
    ['/profile', 'Mon profil'],
  ])('la route %s affiche la page « %s »', (route, title) => {
    renderWithProviders(<App />, { route });

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  });

  it('affiche une page 404 pour une route inconnue', () => {
    renderWithProviders(<App />, { route: '/route/inconnue' });

    expect(screen.getByRole('heading', { name: 'Page introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/');
  });

  it('ouvre et ferme le menu mobile', async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />);

    const burger = screen.getByRole('button', { name: 'Ouvrir le menu' });
    expect(burger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('navigation', { name: 'Navigation mobile' })).not.toBeInTheDocument();

    await user.click(burger);
    expect(screen.getByRole('navigation', { name: 'Navigation mobile' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fermer le menu' })).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('button', { name: 'Fermer le menu' }));
    expect(screen.queryByRole('navigation', { name: 'Navigation mobile' })).not.toBeInTheDocument();
  });
});
