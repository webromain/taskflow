import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AddMemberInput, ProjectRole, UpdateProjectInput } from '@taskflow/shared';
import { ApiError } from '../../api/client';
import {
  addMember,
  createProject,
  deleteProject,
  getProject,
  listProjects,
  removeMember,
  updateMemberRole,
  updateProject,
} from '../../api/projects';
import { queryKeys } from '../../api/queryKeys';

export function useProjectList() {
  return useQuery({ queryKey: [...queryKeys.projects.all, 'list'], queryFn: listProjects });
}

export const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;

export function useProject(id: string) {
  return useQuery({
    queryKey: queryKeys.projects.detail(id),
    queryFn: () => getProject(id),
    // Un projet introuvable le restera : inutile de réessayer avant de l'annoncer.
    retry: (count, error) => !isNotFound(error) && count < 1,
  });
}

/** Liste et détails des projets (compteurs, membres). */
export function useInvalidateProjects() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.projects.all });
}

/**
 * Projets + tâches + tableau de bord : pour ce qui change aussi les tâches (nom du projet affiché
 * sur chaque tâche, tâches supprimées ou désassignées).
 * `leaving` : on quitte la page juste après. Les données sont seulement marquées périmées, sinon
 * le projet serait rechargé (404) et « Projet introuvable » clignoterait avant la redirection.
 */
function useInvalidateAll({ leaving = false } = {}) {
  const queryClient = useQueryClient();
  const refetchType = leaving ? 'none' : 'active';
  return () =>
    Promise.all(
      [queryKeys.projects.all, queryKeys.tasks.all, queryKeys.dashboard].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey, refetchType }),
      ),
    );
}

export function useCreateProject() {
  return useMutation({ mutationFn: createProject, onSuccess: useInvalidateProjects() });
}

/*
 * Les mutations ci-dessous rafraîchissent aussi après un ÉCHEC : un 403, 404 ou 409 signifie
 * souvent que le projet a changé entre-temps (rôle retiré, membre déjà parti…).
 */

export function useUpdateProject(id: string) {
  return useMutation({
    mutationFn: (input: UpdateProjectInput) => updateProject(id, input),
    onSettled: useInvalidateAll(),
  });
}

export function useDeleteProject(id: string) {
  return useMutation({
    mutationFn: () => deleteProject(id),
    onSuccess: useInvalidateAll({ leaving: true }),
    onError: useInvalidateProjects(),
  });
}

export function useAddMember(projectId: string) {
  return useMutation({
    mutationFn: (input: AddMemberInput) => addMember(projectId, input),
    onSettled: useInvalidateProjects(),
  });
}

export function useUpdateMemberRole(projectId: string) {
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: ProjectRole }) =>
      updateMemberRole(projectId, userId, role),
    onSettled: useInvalidateProjects(),
  });
}

/** Retirer quelqu'un d'autre : on reste sur la page. Ses tâches sont désassignées par l'API. */
export function useRemoveMember(projectId: string) {
  return useMutation({
    mutationFn: (userId: string) => removeMember(projectId, userId),
    onSettled: useInvalidateAll(),
  });
}

/** Se retirer soi-même : on n'a plus accès au projet ensuite. */
export function useLeaveProject(projectId: string) {
  return useMutation({
    mutationFn: (userId: string) => removeMember(projectId, userId),
    onSuccess: useInvalidateAll({ leaving: true }),
    onError: useInvalidateProjects(),
  });
}
