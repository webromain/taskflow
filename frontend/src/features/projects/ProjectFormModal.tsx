import { createProjectSchema, type CreateProjectInput, type ProjectDto } from '@taskflow/shared';
import { useState, type FormEvent } from 'react';
import { Button, FormField, Input, Modal, Textarea } from '../../components/ui';
import { fieldErrorsFrom } from '../tasks/format';
import { fieldErrorsFromZod, projectErrorMessage } from './format';

const FIELDS = ['name', 'description', 'endDate'] as const;
type Field = (typeof FIELDS)[number];

export interface ProjectFormModalProps {
  /** Absent : création. Présent : modification. */
  project?: ProjectDto;
  /** Enregistre le projet. En cas d'échec, l'erreur est affichée dans le formulaire. */
  onSubmit: (input: CreateProjectInput) => Promise<unknown>;
  onClose: () => void;
}

/**
 * Formulaire de création / modification, à monter seulement quand il est ouvert.
 * Validation avec le MÊME schéma zod que le serveur, puis erreurs de l'API sous les champs.
 */
export function ProjectFormModal({ project, onSubmit, onClose }: ProjectFormModalProps) {
  const [values, setValues] = useState<Record<Field, string>>({
    name: project?.name ?? '',
    description: project?.description ?? '',
    endDate: project?.endDate ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (field: Field, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '' }));
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const check = createProjectSchema.safeParse({ ...values, endDate: values.endDate || null });
    if (!check.success) {
      setErrors(fieldErrorsFromZod(check.error));
      return;
    }
    setSaving(true);
    try {
      await onSubmit(check.data);
      onClose();
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      setErrors(fieldErrors);
      if (!FIELDS.some((field) => fieldErrors[field])) setFormError(projectErrorMessage(error));
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={project ? 'Modifier le projet' : 'Nouveau projet'}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Annuler
          </Button>
          <Button type="submit" form="project-form" loading={saving}>
            {project ? 'Enregistrer' : 'Créer le projet'}
          </Button>
        </>
      }
    >
      <form id="project-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {formError}
          </p>
        )}
        <FormField label="Nom" required error={errors.name} hint="100 caractères maximum">
          {(field) => (
            <Input
              {...field}
              name="name"
              autoComplete="off"
              value={values.name}
              onChange={(e) => set('name', e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Description" error={errors.description}>
          {(field) => (
            <Textarea
              {...field}
              name="description"
              value={values.description}
              onChange={(e) => set('description', e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Date de fin" error={errors.endDate} hint="Facultative">
          {(field) => (
            <Input
              {...field}
              type="date"
              name="endDate"
              value={values.endDate}
              onChange={(e) => set('endDate', e.target.value)}
            />
          )}
        </FormField>
      </form>
    </Modal>
  );
}
