import { cx } from './cx';

/** Classes communes à Input, Select et Textarea. */
export function fieldClass(invalid: boolean | undefined, className?: string) {
  return cx(
    'block w-full rounded-xl border bg-white text-ink-900 transition-colors',
    'placeholder:text-ink-500 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-ink-100',
    invalid
      ? 'border-red-500 focus:border-red-500 focus:ring-red-200'
      : 'border-ink-300 hover:border-ink-400 focus:border-brand-600 focus:ring-brand-200',
    className,
  );
}
