import { loginSchema } from '@taskflow/shared';
import { Link, useLocation } from 'react-router';
import { Button } from '../../components/ui';
import { AuthCard, FormError, TextField } from './AuthFormParts';
import { useAuth } from './authContext';
import { useAuthForm } from './useAuthForm';

/** Après la connexion, GuestRoute ramène à la page demandée. */
export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const form = useAuthForm({
    initialValues: { email: '', password: '' },
    schema: loginSchema,
    onSubmit: login,
  });

  return (
    <AuthCard
      title="Connexion"
      footer={
        <>
          Pas encore de compte ?{' '}
          <Link
            to="/register"
            state={location.state}
            className="font-medium text-indigo-700 underline"
          >
            Créer un compte
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={form.handleSubmit} className="space-y-4">
        <FormError message={form.formError} />
        <TextField
          label="Adresse e-mail"
          type="email"
          autoComplete="username"
          {...form.field('email')}
        />
        <TextField
          label="Mot de passe"
          type="password"
          autoComplete="current-password"
          {...form.field('password')}
        />
        <Button type="submit" loading={form.saving} className="w-full">
          Se connecter
        </Button>
      </form>
    </AuthCard>
  );
}
