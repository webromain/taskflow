import type {
  AddMemberInput,
  CreateProjectInput,
  MemberDto,
  ProjectDetailDto,
  ProjectDto,
  ProjectRole,
  UpdateProjectInput,
} from '@taskflow/shared';
import { apiFetch } from './client';

const projectPath = (id: string) => `/projects/${encodeURIComponent(id)}`;
const memberPath = (id: string, userId: string) =>
  `${projectPath(id)}/members/${encodeURIComponent(userId)}`;

export function listProjects() {
  return apiFetch<ProjectDto[]>('/projects');
}

/** Détail d'un projet, membres compris (inutile d'appeler GET /projects/:id/members en plus). */
export function getProject(id: string) {
  return apiFetch<ProjectDetailDto>(projectPath(id));
}

export function createProject(input: CreateProjectInput) {
  return apiFetch<ProjectDto>('/projects', { method: 'POST', body: JSON.stringify(input) });
}

export function updateProject(id: string, input: UpdateProjectInput) {
  return apiFetch<ProjectDto>(projectPath(id), { method: 'PATCH', body: JSON.stringify(input) });
}

export function deleteProject(id: string) {
  return apiFetch<void>(projectPath(id), { method: 'DELETE' });
}

export function addMember(projectId: string, input: AddMemberInput) {
  return apiFetch<MemberDto>(`${projectPath(projectId)}/members`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateMemberRole(projectId: string, userId: string, role: ProjectRole) {
  return apiFetch<MemberDto>(memberPath(projectId, userId), {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

/** Retire un membre, ou quitte le projet si `userId` est l'utilisateur connecté. */
export function removeMember(projectId: string, userId: string) {
  return apiFetch<void>(memberPath(projectId, userId), { method: 'DELETE' });
}
