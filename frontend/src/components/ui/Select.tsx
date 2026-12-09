import type { Ref, SelectHTMLAttributes } from 'react';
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
  ref?: Ref<HTMLSelectElement>;
}

export function Select({ options, placeholder, invalid, className, ...props }: SelectProps) {
  return (
    <select
      aria-invalid={invalid || props['aria-invalid'] || undefined}
      className={fieldClass(invalid, className)}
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
