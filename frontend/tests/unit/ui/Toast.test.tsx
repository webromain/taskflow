import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from '../../../src/components/ui';

function Trigger() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast.success('Tâche créée')}>succès</button>
      <button onClick={() => toast.error('Erreur réseau')}>erreur</button>
    </>
  );
}

describe('UT-UI-TOAST : Toast / useToast', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('UT-UI-TOAST-01 : toast.success affiche un message poli (role="status")', async () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'succès' }));
    expect(screen.getByRole('status')).toHaveTextContent('Tâche créée');
  });

  it('UT-UI-TOAST-02 : toast.error est annoncé immédiatement (role="alert")', async () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'erreur' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Erreur réseau');
  });

  it('UT-UI-TOAST-03 : le bouton de fermeture retire la notification', async () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'succès' }));
    await userEvent.click(screen.getByRole('button', { name: 'Fermer la notification' }));
    expect(screen.queryByText('Tâche créée')).not.toBeInTheDocument();
  });

  it('UT-UI-TOAST-04 : disparaît automatiquement après la durée prévue', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider duration={3000}>
        <Trigger />
      </ToastProvider>,
    );
    act(() => screen.getByRole('button', { name: 'succès' }).click());
    expect(screen.getByText('Tâche créée')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(2999));
    expect(screen.getByText('Tâche créée')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText('Tâche créée')).not.toBeInTheDocument();
  });

  it('UT-UI-TOAST-05 : plusieurs notifications s’empilent', async () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'succès' }));
    await userEvent.click(screen.getByRole('button', { name: 'erreur' }));
    expect(screen.getByText('Tâche créée')).toBeInTheDocument();
    expect(screen.getByText('Erreur réseau')).toBeInTheDocument();
  });

  it('UT-UI-TOAST-06 : useToast hors du provider lève une erreur explicite', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Trigger />)).toThrow('useToast doit être utilisé dans un <ToastProvider>');
  });
});
