import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog, Modal } from '../../../src/components/ui';

function ModalHarness({ dismissible = true }: { dismissible?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Ouvrir</button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Nouvelle tâche"
        dismissible={dismissible}
      >
        <input aria-label="Titre" />
        <button>Enregistrer</button>
      </Modal>
    </>
  );
}

describe('UT-UI-MODAL : Modal', () => {
  it('UT-UI-MODAL-01 : fermée, ne rend rien', () => {
    render(
      <Modal open={false} onClose={() => {}} title="Titre">
        contenu
      </Modal>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('UT-UI-MODAL-02 : ouverte, est un dialog modal nommé par son titre, focus sur le premier élément', async () => {
    render(<ModalHarness />);
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir' }));
    const dialog = screen.getByRole('dialog', { name: 'Nouvelle tâche' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'Fermer' })).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('UT-UI-MODAL-03 : Échap ferme et rend le focus au bouton d’origine', async () => {
    render(<ModalHarness />);
    const opener = screen.getByRole('button', { name: 'Ouvrir' });
    await userEvent.click(opener);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
  });

  it('UT-UI-MODAL-04 : le clic sur le fond et le bouton Fermer ferment la fenêtre', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Titre">
        contenu
      </Modal>,
    );
    await userEvent.click(screen.getByTestId('modal-backdrop'));
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('UT-UI-MODAL-05 : le focus reste piégé dans la fenêtre (Tab / Maj+Tab)', async () => {
    render(<ModalHarness />);
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir' }));
    const close = screen.getByRole('button', { name: 'Fermer' });
    const save = screen.getByRole('button', { name: 'Enregistrer' });

    await userEvent.tab(); // Titre
    await userEvent.tab(); // Enregistrer
    expect(save).toHaveFocus();
    await userEvent.tab(); // retour au début
    expect(close).toHaveFocus();
    await userEvent.tab({ shift: true }); // retour à la fin
    expect(save).toHaveFocus();
  });

  it('UT-UI-MODAL-06 : non fermable (dismissible=false) : Échap et fond sans effet, pas de bouton Fermer', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Titre" dismissible={false}>
        contenu
      </Modal>,
    );
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByTestId('modal-backdrop'));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Fermer' })).not.toBeInTheDocument();
  });
});

describe('UT-UI-CONFIRM : ConfirmDialog', () => {
  const baseProps = {
    open: true,
    title: 'Supprimer la tâche ?',
    message: 'Cette action est irréversible.',
  };

  it('UT-UI-CONFIRM-01 : affiche le titre et le message', () => {
    render(<ConfirmDialog {...baseProps} onConfirm={() => {}} onCancel={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Supprimer la tâche ?' })).toHaveTextContent(
      'Cette action est irréversible.',
    );
  });

  it('UT-UI-CONFIRM-02 : Confirmer appelle onConfirm, Annuler appelle onCancel', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        {...baseProps}
        confirmLabel="Supprimer"
        danger
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    const confirm = screen.getByRole('button', { name: 'Supprimer' });
    expect(confirm.className).toContain('bg-red-600');
    await userEvent.click(confirm);
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('UT-UI-CONFIRM-03 : en chargement, les boutons sont bloqués et Échap ne ferme pas', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog {...baseProps} loading onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByRole('button', { name: /Confirmer/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Annuler' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
  });
});
