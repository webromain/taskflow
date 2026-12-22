import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  Badge,
  Button,
  DueBadge,
  EmptyState,
  Spinner,
  TaskPriorityBadge,
  TaskStatusBadge,
} from '../../../src/components/ui';

describe('UT-UI-BADGE : Badge', () => {
  it('UT-UI-BADGE-01 : affiche son contenu avec le ton demandé (neutral par défaut)', () => {
    render(
      <>
        <Badge>Défaut</Badge>
        <Badge tone="danger">Rouge</Badge>
      </>,
    );
    expect(screen.getByText('Défaut')).toHaveAttribute('data-tone', 'neutral');
    expect(screen.getByText('Rouge')).toHaveAttribute('data-tone', 'danger');
  });

  it.each([
    ['TODO', 'À faire', 'neutral'],
    ['IN_PROGRESS', 'En cours', 'info'],
    ['DONE', 'Terminée', 'success'],
  ] as const)('UT-UI-BADGE-02 : statut %s → « %s » (%s)', (status, label, tone) => {
    render(<TaskStatusBadge status={status} />);
    expect(screen.getByText(label)).toHaveAttribute('data-tone', tone);
  });

  it.each([
    ['LOW', 'Priorité basse', 'neutral'],
    ['NORMAL', 'Priorité normale', 'info'],
    ['HIGH', 'Priorité élevée', 'danger'],
  ] as const)('UT-UI-BADGE-03 : priorité %s → « %s » (%s)', (priority, label, tone) => {
    render(<TaskPriorityBadge priority={priority} />);
    expect(screen.getByText(label)).toHaveAttribute('data-tone', tone);
  });

  it('UT-UI-BADGE-04 : DueBadge : « En retard » prime sur « Échéance proche », rien sinon', () => {
    const { rerender, container } = render(<DueBadge isOverdue isDueSoon />);
    expect(screen.getByText('En retard')).toBeInTheDocument();
    expect(screen.queryByText('Échéance proche')).not.toBeInTheDocument();

    rerender(<DueBadge isOverdue={false} isDueSoon />);
    expect(screen.getByText('Échéance proche')).toBeInTheDocument();

    rerender(<DueBadge isOverdue={false} isDueSoon={false} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('UT-UI-EMPTY : EmptyState', () => {
  it('UT-UI-EMPTY-01 : affiche le titre, la description et l’action', () => {
    render(
      <EmptyState
        title="Aucune tâche ne correspond"
        description="Modifiez ou réinitialisez les filtres."
        action={<Button>Réinitialiser les filtres</Button>}
      />,
    );
    expect(screen.getByText('Aucune tâche ne correspond')).toBeInTheDocument();
    expect(screen.getByText('Modifiez ou réinitialisez les filtres.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Réinitialiser les filtres' })).toBeInTheDocument();
  });

  it('UT-UI-EMPTY-02 : sans description ni action, n’affiche que le titre', () => {
    render(<EmptyState title="Aucun projet" />);
    expect(screen.getByText('Aucun projet')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('UT-UI-SPINNER : Spinner', () => {
  it('UT-UI-SPINNER-01 : est annoncé aux lecteurs d’écran avec un libellé par défaut', () => {
    render(<Spinner />);
    expect(screen.getByRole('status')).toHaveTextContent('Chargement…');
  });

  it('UT-UI-SPINNER-02 : accepte un libellé et une taille personnalisés', () => {
    render(<Spinner label="Chargement des tâches" size="lg" />);
    expect(screen.getByRole('status')).toHaveTextContent('Chargement des tâches');
    expect(screen.getByTestId('spinner-icon').getAttribute('class')).toContain('h-10');
  });
});
