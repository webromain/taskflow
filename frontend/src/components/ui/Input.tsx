import type { InputHTMLAttributes, Ref } from 'react';
import { fieldClass } from './fieldStyles';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Champ en erreur : bordure rouge + aria-invalid. */
  invalid?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function Input({ invalid, className, type = 'text', ...props }: InputProps) {
  return (
    <input
      type={type}
      aria-invalid={invalid || props['aria-invalid'] || undefined}
      className={fieldClass(invalid, className)}
      {...props}
    />
  );
}
