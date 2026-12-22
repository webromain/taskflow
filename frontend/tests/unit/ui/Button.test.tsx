import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../../../src/components/ui';

describe('UT-UI-BTN : Button', () => {
  it('UT-UI-BTN-01 : est de type "button" par défaut (pas de soumission accidentelle)', () => {
    render(<Button>Valider</Button>);
    expect(screen.getByRole('button', { name: 'Valider' })).toHaveAttribute('type', 'button');
  });

  it('UT-UI-BTN-02 : appelle onClick au clic', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Valider</Button>);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('UT-UI-BTN-03 : en chargement, est désactivé, aria-busy et affiche un spinner', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Enregistrer
      </Button>,
    );
    const button = screen.getByRole('button', { name: /Enregistrer/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('En cours');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('UT-UI-BTN-04 : disabled empêche le clic', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Valider
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('UT-UI-BTN-05 : la variante danger applique le style rouge et type="submit" est respecté', () => {
    render(
      <Button variant="danger" type="submit">
        Supprimer
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Supprimer' });
    expect(button.className).toContain('bg-red-600');
    expect(button).toHaveAttribute('type', 'submit');
  });
});
