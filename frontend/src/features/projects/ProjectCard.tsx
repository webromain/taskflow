import type { ProjectDto } from '@taskflow/shared';
import { Link } from 'react-router';
import { cx, projectColor, StatusBar } from '../../components/ui';
import { formatDueDate } from '../tasks/format';
import { plural } from './format';
import { RoleLabel, TaskCounts } from './ProjectMeta';

/** Un projet de la liste. Toute la carte est cliquable grâce au lien étendu du titre. */
export function ProjectCard({ project }: { project: ProjectDto }) {
  const titleId = `project-${project.id}-title`;
  return (
    <li
      aria-labelledby={titleId}
      data-testid="project-item"
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-600"
    >
      <div
        className={cx(
          'flex min-h-32 flex-col justify-between gap-5 p-5 text-white',
          projectColor(project.name),
        )}
      >
        <p className="min-h-5 text-[13px] leading-5">
          {project.endDate && <span>Fin : {formatDueDate(project.endDate)}</span>}
        </p>
        <h2 id={titleId} className="text-2xl leading-7 font-bold tracking-[-0.025em] break-words">
          <Link
            to={`/projects/${project.id}`}
            className="underline-offset-4 outline-none group-hover:underline after:absolute after:inset-0"
          >
            {project.name}
          </Link>
        </h2>
      </div>
      <div className="flex flex-1 flex-col p-5">
        {project.description && (
          <p className="mb-5 line-clamp-2 text-sm break-words text-ink-600">
            {project.description}
          </p>
        )}
        <div className="mt-auto">
          <StatusBar counts={project.taskCounts} />
          <div className="mt-3 text-ink-800">
            <TaskCounts counts={project.taskCounts} />
          </div>
          <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-600">
            <RoleLabel role={project.myRole} />
            <span>{plural(project.memberCount, 'membre')}</span>
          </p>
        </div>
      </div>
    </li>
  );
}
