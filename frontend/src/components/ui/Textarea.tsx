import type { Ref, TextareaHTMLAttributes } from 'react';
import { cx } from './cx';
import { fieldClass } from './fieldStyles';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({ invalid, className, rows = 4, ...props }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      aria-invalid={invalid || props['aria-invalid'] || undefined}
      className={fieldClass(invalid, cx('px-3.5 py-2.5 text-base sm:text-sm', className))}
      {...props}
    />
  );
}
