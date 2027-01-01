import type { Ref, SelectHTMLAttributes } from 'react';
import { cx } from './cx';
import { fieldClass } from './fieldStyles';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: readonly SelectOption[];
  /** Première option vide (valeur ""), ex. « Tous les statuts ». */
  placeholder?: string;
  invalid?: boolean;
  /** Même hauteur qu'un bouton `sm`, pour les lignes de liste. */
  compact?: boolean;
  ref?: Ref<HTMLSelectElement>;
}

export function Select({
  options,
  placeholder,
  invalid,
  compact = false,
  className,
  ...props
}: SelectProps) {
  return (
    <select
      aria-invalid={invalid || props['aria-invalid'] || undefined}
      className={fieldClass(
        invalid,
        cx('select-chevron pl-3.5 pr-8 text-sm', compact ? 'h-9' : 'h-11', className),
      )}
      {...props}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
