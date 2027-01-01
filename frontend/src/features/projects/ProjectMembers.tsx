import {
  addMemberSchema,
  PROJECT_ROLE_LABELS,
  PROJECT_ROLES,
  type MemberDto,
  type ProjectDetailDto,
  type ProjectRole,
} from '@taskflow/shared';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import {
  Avatar,
  Button,
  ConfirmDialog,
  FormField,
  Input,
  Select,
  useToast,
} from '../../components/ui';
import { useAuth } from '../auth/authContext';
import { fieldErrorsFrom, formatDueDate } from '../tasks/format';
import { fieldErrorsFromZod, projectErrorMessage } from './format';
import { RoleLabel } from './ProjectMeta';
import { useAddMember, useLeaveProject, useRemoveMember, useUpdateMemberRole } from './useProjects';

const roleOptions = PROJECT_ROLES.map((r) => ({ value: r, label: PROJECT_ROLE_LABELS[r] }));

function AddMemberForm({ projectId }: { projectId: string }) {
  const toast = useToast();
  const add = useAddMember(projectId);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ProjectRole>('MEMBER');
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const check = addMemberSchema.safeParse({ email, role });
    if (!check.success) {
      setErrors(fieldErrorsFromZod(check.error));
      return;
    }
    try {
      const member = await add.mutateAsync(check.data);
      toast.success(`${member.name} a rejoint le projet`);
      setEmail('');
      setRole('MEMBER');
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      setErrors(
        fieldErrors.email || fieldErrors.role ? fieldErrors : { email: projectErrorMessage(error) },
      );
    }
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label="Ajouter un membre"
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
    >
      <FormField label="Adresse e-mail" required error={errors.email} className="flex-1">
        {(field) => (
          <Input
            {...field}
            type="email"
            name="email"
            autoComplete="off"
            placeholder="prenom.nom@exemple.fr"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors({});
            }}
          />
        )}
      </FormField>
      <FormField label="Rôle" error={errors.role} className="sm:w-44">
        {(field) => (
          <Select
            {...field}
            name="role"
            options={roleOptions}
            value={role}
            onChange={(e) => setRole(e.target.value as ProjectRole)}
          />
        )}
      </FormField>
      <Button type="submit" loading={add.isPending} className="sm:mt-[26px]">
        Ajouter
      </Button>
    </form>
  );
}

type Confirmation =
  | { type: 'remove'; member: MemberDto }
  | { type: 'leave'; member: MemberDto }
  | { type: 'demote-self'; member: MemberDto };

/** Onglet « Membres » : consultation pour tous, gestion pour les ADMIN. */
export function ProjectMembers({ project }: { project: ProjectDetailDto }) {
  const toast = useToast();
  const navigate = useNavigate();
  const { user: me } = useAuth();
  const updateRole = useUpdateMemberRole(project.id);
  const remove = useRemoveMember(project.id);
  const leave = useLeaveProject(project.id);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  // Affichée dans la page (et pas en notification) : elle explique quoi faire, il faut le temps de la lire.
  const [error, setError] = useState<string | null>(null);
  const isAdmin = project.myRole === 'ADMIN';

  async function changeRole(member: MemberDto, role: ProjectRole) {
    setError(null);
    try {
      await updateRole.mutateAsync({ userId: member.userId, role });
      toast.success(`${member.name} : ${PROJECT_ROLE_LABELS[role].toLowerCase()}`);
    } catch (err) {
      setError(projectErrorMessage(err));
    }
  }

  function requestRoleChange(member: MemberDto, role: ProjectRole) {
    if (member.userId === me?.id && role !== 'ADMIN') {
      setConfirmation({ type: 'demote-self', member });
    } else {
      void changeRole(member, role);
    }
  }

  async function confirm() {
    if (!confirmation) return;
    const { type, member } = confirmation;
    setError(null);
    try {
      if (type === 'demote-self') {
        await changeRole(member, 'MEMBER');
      } else if (type === 'leave') {
        await leave.mutateAsync(member.userId);
        toast.success(`Vous avez quitté le projet « ${project.name} »`);
        navigate('/projects');
      } else {
        await remove.mutateAsync(member.userId);
        toast.success(`${member.name} ne fait plus partie du projet`);
      }
    } catch (err) {
      setError(projectErrorMessage(err));
    } finally {
      setConfirmation(null);
    }
  }

  return (
    <div className="space-y-4">
      {isAdmin && <AddMemberForm projectId={project.id} />}

      {error && (
        <p role="alert" className="rounded-xl bg-late px-4 py-3 text-sm font-medium text-late-ink">
          {error}
        </p>
      )}

      <ul aria-label="Membres du projet" className="divide-y divide-ink-100 rounded-2xl bg-white">
        {project.members.map((member) => {
          const isMe = member.userId === me?.id;
          const saving = updateRole.isPending && updateRole.variables.userId === member.userId;
          return (
            <li
              key={member.userId}
              aria-label={member.name}
              className="flex flex-col gap-3 px-4 py-3.5 text-[13px] sm:px-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 gap-3">
                <Avatar name={member.name} />
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold break-words text-ink-900">
                    {member.name}
                    {isMe && <span className="font-normal text-ink-500"> (vous)</span>}
                  </p>
                  <p className="break-all text-ink-600">{member.email}</p>
                  <p className="text-ink-500">
                    Membre depuis le {formatDueDate(member.joinedAt.slice(0, 10))}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {isAdmin ? (
                  <div className="w-40">
                    <Select
                      compact
                      aria-label={`Rôle de ${member.name}`}
                      options={roleOptions}
                      value={saving ? updateRole.variables.role : member.role}
                      disabled={saving}
                      onChange={(e) => requestRoleChange(member, e.target.value as ProjectRole)}
                    />
                  </div>
                ) : (
                  <RoleLabel role={member.role} />
                )}
                <div className="flex sm:w-36 sm:justify-end">
                  {isMe ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirmation({ type: 'leave', member })}
                    >
                      Quitter le projet
                    </Button>
                  ) : (
                    isAdmin && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Retirer ${member.name}`}
                        onClick={() => setConfirmation({ type: 'remove', member })}
                      >
                        Retirer
                      </Button>
                    )
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={confirmation?.type === 'remove'}
        title="Retirer ce membre ?"
        message={
          <>
            <strong>{confirmation?.member.name}</strong> n’aura plus accès au projet. Les tâches qui
            lui sont assignées dans ce projet n’auront plus de responsable.
          </>
        }
        confirmLabel="Retirer"
        danger
        loading={remove.isPending}
        onConfirm={confirm}
        onCancel={() => setConfirmation(null)}
      />
      <ConfirmDialog
        open={confirmation?.type === 'leave'}
        title="Quitter le projet ?"
        message="Vous n’aurez plus accès à ce projet, et les tâches qui vous y sont assignées n’auront plus de responsable. Seul un administrateur pourra vous ajouter à nouveau."
        confirmLabel="Quitter"
        danger
        loading={leave.isPending}
        onConfirm={confirm}
        onCancel={() => setConfirmation(null)}
      />
      <ConfirmDialog
        open={confirmation?.type === 'demote-self'}
        title="Abandonner votre rôle d’administrateur ?"
        message="Vous ne pourrez plus modifier le projet ni gérer ses membres. Seul un autre administrateur pourra vous rendre ce rôle."
        confirmLabel="Devenir simple membre"
        loading={updateRole.isPending}
        onConfirm={confirm}
        onCancel={() => setConfirmation(null)}
      />
    </div>
  );
}
