import { cx } from './cx';

const sizes = { sm: 'h-4 w-4', md: 'h-6 w-6', lg: 'h-10 w-10' } as const;

export interface SpinnerProps {
  size?: keyof typeof sizes;
  /** Texte lu par les lecteurs d'écran. */
  label?: string;
  className?: string;
}

/** Indicateur de chargement accessible (role="status"). */
export function Spinner({ size = 'md', label = 'Chargement…', className }: SpinnerProps) {
  return (
    <span role="status" className={cx('inline-flex items-center', className)}>
      <svg
        className={cx('animate-spin text-current', sizes[size])}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden
        data-testid="spinner-icon"
      >
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
          className="opacity-25"
        />
        <path
          d="M22 12a10 10 0 0 0-10-10"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
