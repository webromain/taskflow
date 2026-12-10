import {
  createTaskSchema,
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  TASK_TITLE_MAX_LENGTH,
  type TaskDto,
  type TaskPriority,
  type TaskStatus,
} from '@taskflow/shared';
import { useState, type FormEvent } from 'react';
import { Button, FormField, Input, Modal, Select, Textarea, useToast } from '../../components/ui';
import { errorMessage, fieldErrorsFrom } from './format';
import { useCreateTask, useUpdateTask } from './useTasks';

const statusOptions = TASK_STATUSES.map((s) => ({ value: s, label: TASK_STATUS_LABELS[s] }));
const priorityOptions = TASK_PRIORITIES.map((p) => ({ value: p, label: TASK_PRIORITY_LABELS[p] }));

interface FormValues {
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
}

function initialValues(task?: TaskDto): FormValues {
  return {
    title: task?.title ?? '',
    description: task?.description ?? '',
    priority: task?.priority ?? 'NORMAL',
    status: task?.status ?? 'TODO',
    dueDate: task?.dueDate ?? '',
  };
}

export interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  /** Absent : création. Présent : modification. */
  task?: TaskDto;
}

/**
 * Formulaire de création / modification. Validation côté client avec le MÊME schéma zod que
 * le serveur (shared), puis affichage des erreurs renvoyées par l'API sous les champs.
 * Projet et responsable : ajoutés quand les routes projets (Nicolas) seront disponibles.
 */
export function TaskFormModal({ open, onClose, task }: TaskFormModalProps) {
  // `key` sur le contenu : le formulaire repart des bonnes valeurs à chaque ouverture.
  return (
    <TaskFormModalContent
      key={`${open}-${task?.id ?? 'new'}`}
      open={open}
      onClose={onClose}
      task={task}
    />
  );
}

function TaskFormModalContent({ open, onClose, task }: TaskFormModalProps) {
  const toast = useToast();
  const create = useCreateTask();
  const update = useUpdateTask();
  const [values, setValues] = useState<FormValues>(() => initialValues(task));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const isEdit = Boolean(task);
  const saving = create.isPending || update.isPending;

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: '' }));
  };

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const payload = {
      title: values.title,
      description: values.description,
      priority: values.priority,
      status: values.status,
      dueDate: values.dueDate === '' ? null : values.dueDate,
    };

    const check = createTaskSchema.safeParse(payload);
    if (!check.success) {
      const next: Record<string, string> = {};
      for (const issue of check.error.issues) {
        const field = String(issue.path[0] ?? '');
        if (!next[field]) next[field] = issue.message;
      }
      setErrors(next);
      return;
    }

    try {
      if (task) {
        await update.mutateAsync({ id: task.id, input: payload });
        toast.success('Tâche modifiée');
      } else {
        await create.mutateAsync(payload);
        toast.success('Tâche créée');
      }
      onClose();
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) setFormError(errorMessage(error));
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Modifier la tâche' : 'Nouvelle tâche'}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Annuler
          </Button>
          <Button type="submit" form="task-form" loading={saving}>
            {isEdit ? 'Enregistrer' : 'Créer la tâche'}
          </Button>
        </>
      }
    >
      <form id="task-form" noValidate onSubmit={onSubmit} className="space-y-4">
        {formError && (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {formError}
          </p>
        )}
        <FormField
          label="Titre"
          required
          error={errors.title}
          hint={`${TASK_TITLE_MAX_LENGTH} caractères maximum`}
        >
          {(field) => (
            <Input
              {...field}
              name="title"
              value={values.title}
              onChange={(e) => set('title', e.target.value)}
              autoComplete="off"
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
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Priorité" error={errors.priority}>
            {(field) => (
              <Select
                {...field}
                name="priority"
                options={priorityOptions}
                value={values.priority}
                onChange={(e) => set('priority', e.target.value as TaskPriority)}
              />
            )}
          </FormField>
          <FormField label="Statut" error={errors.status}>
            {(field) => (
              <Select
                {...field}
                name="status"
                options={statusOptions}
                value={values.status}
                onChange={(e) => set('status', e.target.value as TaskStatus)}
              />
            )}
          </FormField>
          <FormField label="Échéance" error={errors.dueDate}>
            {(field) => (
              <Input
                {...field}
                type="date"
                name="dueDate"
                value={values.dueDate}
                onChange={(e) => set('dueDate', e.target.value)}
              />
            )}
          </FormField>
        </div>
      </form>
    </Modal>
  );
}
