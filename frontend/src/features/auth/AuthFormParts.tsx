import type { TaskStatus } from '@taskflow/shared';
import type { ReactNode } from 'react';
import {
  cx,
  FormField,
  Input,
  STATUS_FILL,
  StatusIcon,
  type InputProps,
} from '../../components/ui';

interface TextFieldProps extends InputProps {
  label: string;
  error?: string;
  hint?: string;
}

/** Champ de saisie obligatoire avec libellé, aide et erreur. */
export function TextField({ label, error, hint, ...input }: TextFieldProps) {
  return (
    <FormField label={label} required error={error} hint={hint}>
      {(control) => <Input {...control} {...input} />}
    </FormField>
  );
}

/** Erreur qui ne concerne pas un champ précis (identifiants incorrects, serveur injoignable…). */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-late px-4 py-3 text-sm font-medium text-late-ink">
      {message}
    </p>
  );
}

interface AuthCardProps {
  title: string;
  children: ReactNode;
  /** Lien vers l'autre page (connexion ↔ inscription). */
  footer: ReactNode;
}

/** Mise en page commune à la connexion et à l'inscription. */
export function AuthCard({ title, children, footer }: AuthCardProps) {
  return (
    <div className="mx-auto grid max-w-md gap-12 sm:py-6 lg:max-w-none lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start xl:gap-20">
      <AuthAside />
      <div className="rounded-3xl bg-white p-6 sm:p-8">
        <h1 className="text-[34px] leading-10 font-bold tracking-[-0.035em]">{title}</h1>
        <div className="mt-6">{children}</div>
        <p className="mt-6 text-sm text-ink-600">{footer}</p>
      </div>
    </div>
  );
}

const SAMPLE_COLUMNS: { status: TaskStatus; label: string; tasks: string[] }[] = [
  {
    status: 'TODO',
    label: 'À faire',
    tasks: ['Commander les badges', 'Relancer le traiteur', 'Imprimer le plan'],
  },
  { status: 'IN_PROGRESS', label: 'En cours', tasks: ['Relire le programme', 'Tester la sono'] },
  { status: 'DONE', label: 'Terminées', tasks: ['Réserver la salle'] },
];

/** Grand écran seulement : ce que fait TaskFlow, illustré par quelques tâches d'exemple. */
function AuthAside() {
  return (
    <div aria-hidden className="hidden lg:block">
      <p className="text-5xl leading-[1.08] font-bold tracking-[-0.04em]">
        Le travail de l’équipe,
        <br />
        d’un coup d’œil.
      </p>
      <div className="mt-9 grid grid-cols-3 items-start gap-3">
        {SAMPLE_COLUMNS.map(({ status, label, tasks }) => (
          <div key={status} className={cx('rounded-2xl p-2', STATUS_FILL[status])}>
            <p className="flex items-center gap-2 px-2 pt-2 pb-3 font-bold">
              <StatusIcon status={status} />
              {label}
            </p>
            <div className="space-y-1.5">
              {tasks.map((task) => (
                <p
                  key={task}
                  className="rounded-xl bg-white px-3 py-4 text-sm leading-snug font-medium text-ink-900"
                >
                  {task}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
