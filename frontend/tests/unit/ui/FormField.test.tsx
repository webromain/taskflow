import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FormField, Input } from '../../../src/components/ui';

describe('UT-UI-FIELD : FormField', () => {
  it('UT-UI-FIELD-01 : relie le libellé au contrôle', () => {
    render(<FormField label="Titre">{(p) => <Input {...p} />}</FormField>);
    expect(screen.getByLabelText('Titre')).toBeInstanceOf(HTMLInputElement);
  });

  it('UT-UI-FIELD-02 : affiche l’erreur, la relie via aria-describedby et marque le champ invalide', () => {
    render(
      <FormField label="Titre" error="Le titre est obligatoire" hint="120 caractères max">
        {(p) => <Input {...p} />}
      </FormField>,
    );
    const input = screen.getByLabelText('Titre');
    const error = screen.getByRole('alert');
    expect(error).toHaveTextContent('Le titre est obligatoire');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Le titre est obligatoire');
    // L'aide est remplacée par l'erreur
    expect(screen.queryByText('120 caractères max')).not.toBeInTheDocument();
  });

  it('UT-UI-FIELD-03 : sans erreur, affiche l’aide comme description', () => {
    render(
      <FormField label="Titre" hint="120 caractères max">
        {(p) => <Input {...p} />}
      </FormField>,
    );
    expect(screen.getByLabelText('Titre')).toHaveAccessibleDescription('120 caractères max');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('UT-UI-FIELD-04 : required affiche un astérisque et pose aria-required', () => {
    render(
      <FormField label="Titre" required>
        {(p) => <Input {...p} />}
      </FormField>,
    );
    expect(screen.getByText('*')).toBeInTheDocument();
    expect(screen.getByLabelText(/Titre/)).toHaveAttribute('aria-required', 'true');
  });

  it('UT-UI-FIELD-05 : utilise l’id imposé', () => {
    render(
      <FormField label="Titre" id="task-title">
        {(p) => <Input {...p} />}
      </FormField>,
    );
    expect(screen.getByLabelText('Titre')).toHaveAttribute('id', 'task-title');
  });
});
