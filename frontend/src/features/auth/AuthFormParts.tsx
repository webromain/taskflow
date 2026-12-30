import type { ReactNode } from 'react';
import { FormField, Input, type InputProps } from '../../components/ui';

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
    <p
      role="alert"
      className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
    >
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
    <div className="mx-auto max-w-md sm:py-8">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        {children}
      </div>
      <p className="mt-4 text-center text-sm text-slate-600">{footer}</p>
    </div>
  );
}
