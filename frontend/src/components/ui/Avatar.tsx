import { cx } from './cx';
import { projectColor } from './projectColor';

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const last = words.length > 1 ? words[words.length - 1]! : '';
  return ([...words[0]!][0] ?? '').concat([...last][0] ?? '').toUpperCase();
}

/** Initiales d'une personne, dans un rond. Décoratif : son nom est toujours écrit à côté. */
export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink-900 text-xs font-semibold text-white in-aria-[current=page]:bg-white in-aria-[current=page]:text-ink-900"
    >
      {initials(name)}
    </span>
  );
}

/** Initiale d'un projet, dans un carré à sa couleur. Sans projet : carré neutre. */
export function ProjectMark({ name, className }: { name?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-sm font-bold',
        name ? cx(projectColor(name), 'text-white') : 'bg-ink-100 text-ink-500',
        className,
      )}
    >
      {name ? [...name][0]!.toUpperCase() : '–'}
    </span>
  );
}
