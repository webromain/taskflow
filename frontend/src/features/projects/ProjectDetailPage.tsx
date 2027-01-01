import type { ProjectDetailDto, UpdateProjectInput } from '@taskflow/shared';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  Button,
  ConfirmDialog,
  cx,
  EmptyState,
  projectColor,
  Spinner,
  useToast,
} from '../../components/ui';
import { formatDueDate } from '../tasks/format';
import { projectErrorMessage, totalTasks } from './format';
import { LoadError } from './LoadError';
import { ProjectFormModal } from './ProjectFormModal';
import { ProjectMembers } from './ProjectMembers';
import { RoleLabel, TaskCounts } from './ProjectMeta';
import { ProjectTasks } from './ProjectTasks';
import { Tabs } from './Tabs';
import { isNotFound, useDeleteProject, useProject, useUpdateProject } from './useProjects';

export default function ProjectDetailPage() {
  const { projectId = '' } = useParams();
  // `key` : passer d'un projet à un autre repart d'un état neuf (onglet, page, fenêtres).
  return <ProjectDetail key={projectId} projectId={projectId} />;
}

function ProjectDetail({ projectId }: { projectId: string }) {
  const query = useProject(projectId);

  // Testé en premier : le projet peut disparaître (ou nous être retiré) alors qu'il est affiché.
  if (isNotFound(query.error)) {
    return (
      <div className="space-y-6">
        <h1 className="text-[34px] leading-10 font-bold tracking-[-0.035em]">Projet introuvable</h1>
        <EmptyState
          title="Ce projet n’existe pas ou ne vous est pas accessible"
          description="Il a peut-être été supprimé, ou vous n’en êtes plus membre."
          action={
            <Link
              to="/projects"
              className="font-medium underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900"
            >
              Retour aux projets
            </Link>
          }
        />
      </div>
    );
  }

  if (!query.data) {
    return (
      <div className="space-y-6">
        <h1 className="text-[34px] leading-10 font-bold tracking-[-0.035em]">Détail du projet</h1>
        {query.isError ? (
          <LoadError
            title="Impossible de charger le projet."
            error={query.error}
            onRetry={() => query.refetch()}
          />
        ) : (
          <div className="flex justify-center py-12 text-ink-900">
            <Spinner size="lg" label="Chargement du projet…" />
          </div>
        )}
      </div>
    );
  }

  return <ProjectContent project={query.data} />;
}

function ProjectContent({ project }: { project: ProjectDetailDto }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const update = useUpdateProject(project.id);
  const remove = useDeleteProject(project.id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // L'onglet est gardé dans l'URL : il survit au rechargement et se partage.
  const activeTab = searchParams.get('onglet') === 'membres' ? 'membres' : 'taches';
  const isAdmin = project.myRole === 'ADMIN';
  const taskCount = totalTasks(project.taskCounts);

  async function submit(input: UpdateProjectInput) {
    await update.mutateAsync(input);
    toast.success('Projet modifié');
  }

  async function confirmDelete() {
    try {
      await remove.mutateAsync();
      toast.success(`Projet « ${project.name} » supprimé`);
      navigate('/projects');
    } catch (error) {
      toast.error(projectErrorMessage(error));
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className={cx('rounded-2xl p-5 text-white sm:p-7', projectColor(project.name))}>
        <Link
          to="/projects"
          className="text-sm font-medium underline decoration-white/50 underline-offset-4 hover:decoration-white"
        >
          ← Tous les projets
        </Link>
        <div className="mt-6 flex flex-col gap-4 sm:mt-10 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-[34px] leading-10 font-bold tracking-[-0.035em] break-words sm:text-5xl sm:leading-[1.1]">
              {project.name}
            </h1>
            {project.description && (
              <p className="mt-3 max-w-2xl text-[15px] break-words whitespace-pre-line">
                {project.description}
              </p>
            )}
          </div>
          {isAdmin && (
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button variant="onColor" size="sm" onClick={() => setEditing(true)}>
                Modifier le projet
              </Button>
              <Button variant="onColorGhost" size="sm" onClick={() => setDeleting(true)}>
                Supprimer le projet
              </Button>
            </div>
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-[13px]">
          <TaskCounts counts={project.taskCounts} />
          <span>
            Votre rôle : <RoleLabel role={project.myRole} />
          </span>
          {project.endDate && <span>Fin : {formatDueDate(project.endDate)}</span>}
        </div>
      </div>

      <Tabs
        label="Contenu du projet"
        active={activeTab}
        onChange={(id) =>
          setSearchParams(id === 'membres' ? { onglet: id } : {}, { replace: true })
        }
        tabs={[
          {
            id: 'taches',
            label: `Tâches (${taskCount})`,
            content: <ProjectTasks projectId={project.id} />,
          },
          {
            id: 'membres',
            label: `Membres (${project.memberCount})`,
            content: <ProjectMembers project={project} />,
          },
        ]}
      />

      {editing && (
        <ProjectFormModal project={project} onSubmit={submit} onClose={() => setEditing(false)} />
      )}
      <ConfirmDialog
        open={deleting}
        title="Supprimer le projet ?"
        message={
          <>
            Le projet <strong>« {project.name} »</strong>
            {taskCount > 0 && (
              <>
                {' '}
                et <strong>{taskCount > 1 ? `ses ${taskCount} tâches` : 'sa tâche'}</strong>
              </>
            )}{' '}
            {taskCount > 0 ? 'seront définitivement supprimés' : 'sera définitivement supprimé'},
            pour tous les membres.
          </>
        }
        confirmLabel="Supprimer définitivement"
        danger
        loading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(false)}
      />
    </div>
  );
}
