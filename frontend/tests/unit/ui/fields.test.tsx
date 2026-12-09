import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Input, Select, Textarea } from '../../../src/components/ui';

describe('UT-UI-INPUT : Input', () => {
  it('UT-UI-INPUT-01 : transmet la saisie via onChange', async () => {
    const onChange = vi.fn();
    render(<Input aria-label="Titre" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText('Titre'), 'abc');
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(screen.getByLabelText('Titre')).toHaveValue('abc');
  });

  it('UT-UI-INPUT-02 : invalid pose aria-invalid et la bordure rouge', () => {
    render(<Input aria-label="Titre" invalid />);
    const input = screen.getByLabelText('Titre');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.className).toContain('border-red-500');
  });

  it('UT-UI-INPUT-03 : sans erreur, pas d’aria-invalid ; le ref est transmis', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Input aria-label="Titre" ref={ref} />);
    expect(screen.getByLabelText('Titre')).not.toHaveAttribute('aria-invalid');
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
  });
});

describe('UT-UI-TEXTAREA : Textarea', () => {
  it('UT-UI-TEXTAREA-01 : saisie multiligne et 4 lignes par défaut', async () => {
    render(<Textarea aria-label="Description" />);
    const textarea = screen.getByLabelText('Description');
    await userEvent.type(textarea, 'ligne 1{enter}ligne 2');
    expect(textarea).toHaveValue('ligne 1\nligne 2');
    expect(textarea).toHaveAttribute('rows', '4');
  });

  it('UT-UI-TEXTAREA-02 : invalid pose aria-invalid', () => {
    render(<Textarea aria-label="Description" invalid />);
    expect(screen.getByLabelText('Description')).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('UT-UI-SELECT : Select', () => {
  const options = [
    { value: 'TODO', label: 'À faire' },
    { value: 'DONE', label: 'Terminée' },
  ];

  it('UT-UI-SELECT-01 : affiche le placeholder (valeur vide) puis les options', () => {
    render(<Select aria-label="Statut" options={options} placeholder="Tous les statuts" />);
    const opts = screen.getAllByRole('option');
    expect(opts.map((o) => o.textContent)).toEqual(['Tous les statuts', 'À faire', 'Terminée']);
    expect(opts[0]).toHaveValue('');
  });

  it('UT-UI-SELECT-02 : sélectionner une option déclenche onChange avec sa valeur', async () => {
    const onChange = vi.fn((e: React.ChangeEvent<HTMLSelectElement>) => e.target.value);
    render(<Select aria-label="Statut" options={options} onChange={onChange} />);
    await userEvent.selectOptions(screen.getByLabelText('Statut'), 'DONE');
    expect(onChange).toHaveReturnedWith('DONE');
  });

  it('UT-UI-SELECT-03 : invalid pose aria-invalid', () => {
    render(<Select aria-label="Statut" options={options} invalid />);
    expect(screen.getByLabelText('Statut')).toHaveAttribute('aria-invalid', 'true');
  });
});
