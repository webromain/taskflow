import { PASSWORD_MIN_LENGTH, registerFormSchema, type RegisterFormInput } from '@taskflow/shared';
import { Link, useLocation } from 'react-router';
import { Button, useToast } from '../../components/ui';
import { AuthCard, FormError, TextField } from './AuthFormParts';
import { useAuth } from './authContext';
import { useAuthForm } from './useAuthForm';

/** L'inscription ouvre la session : GuestRoute redirige ensuite vers l'application. */
export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const location = useLocation();

  async function onSubmit({ name, email, password }: RegisterFormInput) {
    await register({ name, email, password });
    toast.success(`Bienvenue sur TaskFlow, ${name} !`);
  }

  const form = useAuthForm({
    initialValues: { name: '', email: '', password: '', confirmPassword: '' },
    schema: registerFormSchema,
    onSubmit,
  });

  return (
    <AuthCard
      title="Inscription"
      footer={
        <>
          Déjà un compte ?{' '}
          <Link
            to="/login"
            state={location.state}
            className="font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900"
          >
            Se connecter
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={form.handleSubmit} className="space-y-4">
        <FormError message={form.formError} />
        <TextField label="Nom" autoComplete="name" {...form.field('name')} />
        <TextField
          label="Adresse e-mail"
          type="email"
          autoComplete="username"
          {...form.field('email')}
        />
        <TextField
          label="Mot de passe"
          type="password"
          autoComplete="new-password"
          hint={`${PASSWORD_MIN_LENGTH} caractères minimum, avec au moins une lettre et un chiffre`}
          {...form.field('password')}
        />
        <TextField
          label="Confirmer le mot de passe"
          type="password"
          autoComplete="new-password"
          {...form.field('confirmPassword')}
        />
        <Button type="submit" loading={form.saving} className="w-full">
          Créer mon compte
        </Button>
      </form>
    </AuthCard>
  );
}
