import type { InputHTMLAttributes, Ref } from 'react';
import { cx } from './cx';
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
      className={fieldClass(invalid, cx('h-11 px-3.5 text-base sm:text-sm', className))}
      {...props}
    />
  );
}
