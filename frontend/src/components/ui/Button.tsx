import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';
import { Spinner } from './Spinner';

const variants = {
  primary: 'bg-ink-900 text-white hover:bg-ink-700 focus-visible:outline-brand-600',
  secondary: 'bg-ink-200 text-ink-900 hover:bg-ink-300 focus-visible:outline-brand-600',
  danger: 'bg-red-600 text-white hover:bg-red-700 focus-visible:outline-red-600',
  ghost: 'text-ink-700 hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-brand-600',
  /** Sur un aplat de couleur (en-tête d'un projet) : bouton principal, puis discret. */
  onColor: 'bg-white text-ink-900 hover:bg-ink-100 focus-visible:outline-white',
  onColorGhost: 'text-white hover:bg-black/20 focus-visible:outline-white',
} as const;

const sizes = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-sm',
  /** Carré, pour une icône seule (toujours avec un aria-label). */
  icon: 'h-9 w-9',
} as const;

export type ButtonVariant = keyof typeof variants;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: keyof typeof sizes;
  /** Affiche un spinner et désactive le bouton (évite les doubles soumissions). */
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && <Spinner size="sm" label="En cours…" />}
      {children}
    </button>
  );
}
