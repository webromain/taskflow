import { useId, type ReactNode } from 'react';

/** Props à transmettre au contrôle (Input, Select, Textarea…) pour le relier à son libellé et à ses messages. */
export interface FieldControlProps {
  id: string;
  invalid: boolean;
  'aria-describedby'?: string;
  'aria-required'?: true;
}

export interface FormFieldProps {
  label: string;
  /** Message d'erreur (validation client ou serveur). */
  error?: string;
  /** Aide affichée sous le champ quand il n'y a pas d'erreur. */
  hint?: string;
  required?: boolean;
  /** Identifiant imposé du contrôle (sinon généré). */
  id?: string;
  className?: string;
  /**
   * Render prop : reçoit l'id et les attributs ARIA à poser sur le contrôle.
   * Ex. : <FormField label="Titre" error={e}>{(p) => <Input {...p} {...register('title')} />}</FormField>
   */
  children: (control: FieldControlProps) => ReactNode;
}

export function FormField({
  label,
  error,
  hint,
  required,
  id,
  className,
  children,
}: FormFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const errorId = `${controlId}-error`;
  const hintId = `${controlId}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={className}>
      <label
        htmlFor={controlId}
        className="mb-1.5 block text-[13px] leading-5 font-semibold text-ink-800"
      >
        {label}
        {required && (
          <span className="ml-0.5 text-red-600" aria-hidden>
            *
          </span>
        )}
      </label>
      {children({
        id: controlId,
        invalid: Boolean(error),
        'aria-describedby': describedBy,
        'aria-required': required ? true : undefined,
      })}
      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-[13px] text-red-700">
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="mt-1.5 text-xs text-ink-500">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
