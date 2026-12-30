import { useMutation } from '@tanstack/react-query';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { ZodType } from 'zod';
import { ApiError } from '../../api/client';

type Values = Record<string, string>;
type Errors<V> = Partial<Record<keyof V, string>>;

interface AuthFormOptions<V extends Values, Data> {
  initialValues: V;
  /** Même schéma zod que le serveur (shared). */
  schema: ZodType<Data>;
  /** Appelé avec les données validées. Une erreur levée est affichée dans le formulaire. */
  onSubmit: (data: Data) => Promise<void>;
}

/** Répartit une erreur de l'API : sous les champs concernés, sinon en tête de formulaire. */
function splitServerError<V extends Values>(error: unknown, values: V) {
  const fields: Errors<V> = {};
  for (const { field, message } of error instanceof ApiError ? error.details : []) {
    if (field in values) fields[field as keyof V] ??= message;
  }
  // 409 : seul l'e-mail peut être en conflit sur un compte.
  if (error instanceof ApiError && error.status === 409 && 'email' in values) {
    fields['email' as keyof V] = error.message;
  }
  if (Object.keys(fields).length > 0) return { fields, form: null };
  const form = error instanceof ApiError ? error.message : 'Une erreur inattendue est survenue.';
  return { fields, form };
}

/** Logique commune aux formulaires de compte : valeurs, validation, envoi, erreurs. */
export function useAuthForm<V extends Values, Data>({
  initialValues,
  schema,
  onSubmit,
}: AuthFormOptions<V, Data>) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Errors<V>>({});
  const [formError, setFormError] = useState<string | null>(null);
  // gcTime 0 : les variables contiennent des mots de passe, elles ne restent pas en mémoire.
  const mutation = useMutation({ mutationFn: onSubmit, gcTime: 0 });
  // isPending n'est à jour qu'au rendu suivant : ce verrou bloque un double envoi immédiat.
  const sending = useRef(false);

  /** Affiche les erreurs et place le focus sur le premier champ concerné. */
  function showErrors(form: HTMLFormElement, next: Errors<V>) {
    setErrors(next);
    const first = Object.keys(initialValues).find((name) => next[name]);
    const control = first ? form.elements.namedItem(first) : null;
    if (control instanceof HTMLElement) control.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const form = event.currentTarget;
    setErrors({});
    setFormError(null);

    const check = schema.safeParse(values);
    if (!check.success) {
      const next: Errors<V> = {};
      for (const issue of check.error.issues) next[issue.path[0] as keyof V] ??= issue.message;
      showErrors(form, next);
      return;
    }

    sending.current = true;
    try {
      await mutation.mutateAsync(check.data);
    } catch (error) {
      const { fields, form: message } = splitServerError(error, values);
      setFormError(message);
      showErrors(form, fields);
    } finally {
      sending.current = false;
    }
  }

  return {
    values,
    formError,
    saving: mutation.isPending,
    handleSubmit,
    /** Remplace toutes les valeurs (ex. après un enregistrement). */
    reset: (next: V) => setValues(next),
    /** Props d'un champ : <TextField label="…" {...form.field('email')} /> */
    field: (name: keyof V & string) => ({
      name,
      value: values[name],
      error: errors[name],
      onChange: (event: ChangeEvent<HTMLInputElement>) => {
        const { value } = event.target;
        setValues((current) => ({ ...current, [name]: value }));
        setErrors((current) => ({ ...current, [name]: undefined }));
      },
    }),
  };
}
