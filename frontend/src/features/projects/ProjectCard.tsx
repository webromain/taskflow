import type { ProjectDto } from '@taskflow/shared';
import { Link } from 'react-router';
import { formatDueDate } from '../tasks/format';
import { plural } from './format';
import { RoleBadge, TaskCountBadges } from './ProjectMeta';

/** Un projet de la liste. Toute la carte est cliquable grâce au lien étendu du titre. */
export function ProjectCard({ project }: { project: ProjectDto }) {
  const titleId = `project-${project.id}-title`;
  return (
    <li
      aria-labelledby={titleId}
      data-testid="project-item"
      className="relative flex flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors focus-within:border-indigo-400 hover:border-indigo-300"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id={titleId} className="min-w-0 font-semibold break-words text-slate-900">
          <Link
            to={`/projects/${project.id}`}
            className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-indigo-600"
          >
            {project.name}
          </Link>
        </h2>
        <RoleBadge role={project.myRole} />
      </div>
      {project.description && (
        <p className="mt-1 line-clamp-2 text-sm break-words text-slate-600">
          {project.description}
        </p>
      )}
      <div className="mt-auto space-y-2 pt-3">
        <TaskCountBadges counts={project.taskCounts} />
        <p className="flex flex-wrap gap-x-3 text-xs text-slate-500">
          <span>{plural(project.memberCount, 'membre')}</span>
          {project.endDate && <span>Fin : {formatDueDate(project.endDate)}</span>}
        </p>
      </div>
    </li>
  );
}
