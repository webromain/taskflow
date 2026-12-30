import type { ProjectDto } from '@taskflow/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import ProjectsPage from '../../../src/features/projects/ProjectsPage';
import { jsonResponse, renderWithProviders } from '../../utils';
import { apiError, makeProject, mockApi } from './helpers';

describe('UT-FRONT-PROJ : page Projets', () => {
  it('UT-FRONT-PROJ-01 : affiche une carte par projet : rôle, membres, compteurs, date de fin', async () => {
    mockApi({
      'GET /api/projects': () =>
        jsonResponse([
          makeProject(),
          makeProject({
            id: 'p2',
            name: 'Migration',
            description: null,
            endDate: null,
            myRole: 'MEMBER',
            memberCount: 1,
          }),
        ]),
    });
    renderWithProviders(<ProjectsPage />);
    expect(screen.getByRole('status')).toHaveTextContent('Chargement des projets…');

    const [first, second] = await screen.findAllByTestId('project-item');
    expect(screen.getByText('2 projets')).toBeInTheDocument();
    expect(within(first!).getByRole('link', { name: 'Site vitrine' })).toHaveAttribute(
      'href',
      '/projects/p1',
    );
    for (const text of [
      'Refonte du site',
      'Administrateur',
      '2 membres',
      'À faire : 2',
      'En cours : 1',
      'Terminées : 0',
      'Fin : 3 janv. 2027',
    ]) {
      expect(within(first!).getByText(text)).toBeInTheDocument();
    }
    expect(within(second!).getByText('Membre')).toBeInTheDocument();
    expect(within(second!).getByText('1 membre')).toBeInTheDocument();
    expect(within(second!).queryByText(/^Fin/)).not.toBeInTheDocument();
  });

  it('UT-FRONT-PROJ-02 : aucun projet → invitation à en créer un', async () => {
    mockApi({ 'GET /api/projects': () => jsonResponse([]) });
    renderWithProviders(<ProjectsPage />);
    expect(await screen.findByText('Aucun projet pour le moment')).toBeInTheDocument();
  });

  it('UT-FRONT-PROJ-03 : erreur de chargement → message, puis Réessayer recharge la liste', async () => {
    let fail = true;
    mockApi({
      'GET /api/projects': () =>
        fail
          ? apiError(500, 'INTERNAL_ERROR', 'Une erreur interne est survenue')
          : jsonResponse([makeProject()]),
    });
    renderWithProviders(<ProjectsPage />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Impossible de charger les projets.');
    fail = false;
    await userEvent.click(within(alert).getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('link', { name: 'Site vitrine' })).toBeInTheDocument();
  });

  it('UT-FRONT-PROJ-04 : création : nom obligatoire côté client, puis POST, notification et liste à jour', async () => {
    const projects: ProjectDto[] = [];
    const api = mockApi({
      'GET /api/projects': () => jsonResponse(projects),
      'POST /api/projects': () => {
        projects.push(makeProject({ name: 'Nouveau site' }));
        return jsonResponse(projects[0], 201);
      },
    });
    renderWithProviders(<ProjectsPage />);
    await screen.findByText('Aucun projet pour le moment');
    await userEvent.click(screen.getAllByRole('button', { name: 'Nouveau projet' })[0]!);
    const dialog = screen.getByRole('dialog', { name: 'Nouveau projet' });

    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer le projet' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Le nom du projet est obligatoire');
    expect(api.calls('POST', '/api/projects')).toEqual([]);

    await userEvent.type(within(dialog).getByLabelText(/Nom/), ' Nouveau site ');
    await userEvent.type(within(dialog).getByLabelText('Date de fin'), '2027-01-03');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer le projet' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.calls('POST', '/api/projects')).toEqual([
      { name: 'Nouveau site', description: null, endDate: '2027-01-03' },
    ]);
    expect(screen.getByText('Projet « Nouveau site » créé')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nouveau site' })).toBeInTheDocument();
  });

  it('UT-FRONT-PROJ-05 : les erreurs du serveur s’affichent sous le champ ou en tête du formulaire', async () => {
    let response = () => apiError(400, 'VALIDATION_ERROR', 'Nom refusé', 'name');
    mockApi({
      'GET /api/projects': () => jsonResponse([]),
      'POST /api/projects': () => response(),
    });
    renderWithProviders(<ProjectsPage />);
    await userEvent.click(screen.getAllByRole('button', { name: 'Nouveau projet' })[0]!);
    const dialog = screen.getByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Créer le projet' });

    await userEvent.type(within(dialog).getByLabelText(/Nom/), 'Site');
    await userEvent.click(submit);
    expect(await within(dialog).findByText('Nom refusé')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Nom/)).toHaveAttribute('aria-invalid', 'true');

    response = () => apiError(500, 'INTERNAL_ERROR', 'Une erreur interne est survenue');
    await userEvent.click(submit);
    expect(await within(dialog).findByText('Une erreur interne est survenue')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Nom/)).toHaveValue('Site');
  });
});
