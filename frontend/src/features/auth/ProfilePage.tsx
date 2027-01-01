import {
  emailSchema,
  nameSchema,
  PASSWORD_MIN_LENGTH,
  passwordSchema,
  type PublicUser,
  type UpdateProfileInput,
} from '@taskflow/shared';
import { useState, type ReactNode } from 'react';
import { z } from 'zod';
import { Button, useToast } from '../../components/ui';
import { FormError, TextField } from './AuthFormParts';
import { useAuth } from './authContext';
import { useAuthForm } from './useAuthForm';
import { useUpdateProfile } from './useUpdateProfile';

const identitySchema = z.object({ name: nameSchema, email: emailSchema });

const passwordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Le mot de passe actuel est obligatoire'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas',
    path: ['confirmPassword'],
  });

const emptyPasswords = { currentPassword: '', newPassword: '', confirmPassword: '' };
const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-5 sm:p-7">
      <h2 className="mb-5 text-xl font-bold tracking-[-0.02em]">{title}</h2>
      {children}
    </section>
  );
}

function IdentityForm({ user }: { user: PublicUser }) {
  const toast = useToast();
  const updateProfile = useUpdateProfile();
  /** Dernières valeurs enregistrées : seuls les champs réellement modifiés sont envoyés. */
  const [saved, setSaved] = useState({ name: user.name, email: user.email });

  const form = useAuthForm({
    initialValues: saved,
    schema: identitySchema,
    onSubmit: async ({ name, email }) => {
      const changes: UpdateProfileInput = {};
      if (name !== saved.name) changes.name = name;
      if (email !== saved.email) changes.email = email;
      if (Object.keys(changes).length === 0) {
        form.reset(saved);
        toast.info('Aucune modification à enregistrer');
        return;
      }
      const updated = await updateProfile(changes);
      const next = { name: updated.name, email: updated.email };
      setSaved(next);
      form.reset(next);
      toast.success('Profil mis à jour');
    },
  });

  return (
    <form noValidate onSubmit={form.handleSubmit} className="space-y-4">
      <FormError message={form.formError} />
      <TextField label="Nom" autoComplete="name" {...form.field('name')} />
      <TextField
        label="Adresse e-mail"
        type="email"
        autoComplete="email"
        {...form.field('email')}
      />
      <Button type="submit" loading={form.saving}>
        Enregistrer
      </Button>
    </form>
  );
}

function PasswordForm({ user }: { user: PublicUser }) {
  const toast = useToast();
  const updateProfile = useUpdateProfile();

  const form = useAuthForm({
    initialValues: emptyPasswords,
    schema: passwordFormSchema,
    onSubmit: async ({ currentPassword, newPassword }) => {
      await updateProfile({ currentPassword, newPassword });
      form.reset(emptyPasswords);
      toast.success('Mot de passe modifié');
    },
  });

  return (
    <form noValidate onSubmit={form.handleSubmit} className="space-y-4">
      <FormError message={form.formError} />
      {/* Permet au gestionnaire de mots de passe de savoir quel compte mettre à jour. */}
      <input type="text" autoComplete="username" value={user.email} readOnly hidden />
      <TextField
        label="Mot de passe actuel"
        type="password"
        autoComplete="current-password"
        {...form.field('currentPassword')}
      />
      <TextField
        label="Nouveau mot de passe"
        type="password"
        autoComplete="new-password"
        hint={`${PASSWORD_MIN_LENGTH} caractères minimum, avec au moins une lettre et un chiffre`}
        {...form.field('newPassword')}
      />
      <TextField
        label="Confirmer le nouveau mot de passe"
        type="password"
        autoComplete="new-password"
        {...form.field('confirmPassword')}
      />
      <Button type="submit" loading={form.saving}>
        Changer le mot de passe
      </Button>
    </form>
  );
}

export default function ProfilePage() {
  const { user } = useAuth();
  if (!user) return null; // ProtectedRoute redirige déjà vers /login

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[34px] leading-10 font-bold tracking-[-0.035em]">Mon profil</h1>
        <p className="mt-1 text-sm text-ink-600">
          Membre depuis le {dateFormatter.format(new Date(user.createdAt))}
        </p>
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Section title="Informations personnelles">
          <IdentityForm user={user} />
        </Section>
        <Section title="Mot de passe">
          <PasswordForm user={user} />
        </Section>
      </div>
    </div>
  );
}
