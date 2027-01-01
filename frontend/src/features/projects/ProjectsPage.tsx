import type { CreateProjectInput } from '@taskflow/shared';
import { useState } from 'react';
import { Button, EmptyState, Spinner, useToast } from '../../components/ui';
import { plural } from './format';
import { LoadError } from './LoadError';
import { ProjectCard } from './ProjectCard';
import { ProjectFormModal } from './ProjectFormModal';
import { useCreateProject, useProjectList } from './useProjects';

export default function ProjectsPage() {
  const toast = useToast();
  const list = useProjectList();
  const create = useCreateProject();
  const [creating, setCreating] = useState(false);
  const projects = list.data;
  const newProjectButton = (
    <Button className="shrink-0" onClick={() => setCreating(true)}>
      Nouveau projet
    </Button>
  );

  async function submit(input: CreateProjectInput) {
    const project = await create.mutateAsync(input);
    toast.success(`Projet « ${project.name} » créé`);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[34px] leading-10 font-bold tracking-[-0.035em]">Projets</h1>
          {projects && (
            <p className="mt-1 text-sm text-ink-600" aria-live="polite">
              {plural(projects.length, 'projet')}
            </p>
          )}
        </div>
        {newProjectButton}
      </div>

      {projects ? (
        projects.length === 0 ? (
          <EmptyState
            title="Aucun projet pour le moment"
            description="Créez un projet pour regrouper des tâches et travailler à plusieurs."
            action={newProjectButton}
          />
        ) : (
          <ul
            aria-label="Liste des projets"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </ul>
        )
      ) : list.isError ? (
        <LoadError
          title="Impossible de charger les projets."
          error={list.error}
          onRetry={() => list.refetch()}
        />
      ) : (
        <div className="flex justify-center py-12 text-ink-900">
          <Spinner size="lg" label="Chargement des projets…" />
        </div>
      )}

      {creating && <ProjectFormModal onSubmit={submit} onClose={() => setCreating(false)} />}
    </div>
  );
}
