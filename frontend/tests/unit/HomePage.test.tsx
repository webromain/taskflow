import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import HomePage from '../../src/pages/HomePage';
import { jsonResponse, renderWithProviders } from '../utils';

const now = new Date().toISOString();

describe('HomePage - statut de l’API', () => {
  it('affiche « API opérationnelle » quand /api/health répond 200', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ status: 'ok', db: 'up', timestamp: now })));

    renderWithProviders(<HomePage />);

    expect(await screen.findByText(/API opérationnelle/)).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith('/api/health');
  });

  it('affiche un avertissement quand la base est indisponible (503)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ status: 'degraded', db: 'down', timestamp: now }, 503)),
    );

    renderWithProviders(<HomePage />);

    expect(await screen.findByText(/base de données est indisponible/)).toBeInTheDocument();
  });

  it('affiche « API injoignable » quand le réseau échoue', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    renderWithProviders(<HomePage />);

    expect(await screen.findByText(/API injoignable/)).toBeInTheDocument();
  });

  it('affiche « API injoignable » si la réponse ne respecte pas le contrat', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ foo: 'bar' })));

    renderWithProviders(<HomePage />);

    expect(await screen.findByText(/API injoignable/)).toBeInTheDocument();
  });

  it('affiche les trois indicateurs de statut', () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => {})));

    renderWithProviders(<HomePage />);

    expect(screen.getByText('À faire')).toBeInTheDocument();
    expect(screen.getByText('En cours')).toBeInTheDocument();
    expect(screen.getByText('Terminée')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Vérification');
  });
});
