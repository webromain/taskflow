import { useQuery } from '@tanstack/react-query';
import type { MemberDto, UserSummary } from '@taskflow/shared';
import { useContext } from 'react';
import { getProject } from '../../api/projects';
import { queryKeys } from '../../api/queryKeys';
import { AuthContext } from '../auth/authContext';

export { useProjectList as useMyProjects } from '../projects/useProjects';

/**
 * Membres d'un projet, pour choisir un responsable. Même clé que le détail du projet :
 * les deux écrans partagent le cache. Aucun appel tant qu'aucun projet n'est choisi.
 */
export function useProjectMembers(projectId: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.projects.detail(projectId ?? ''),
    queryFn: () => getProject(projectId!),
    enabled: Boolean(projectId),
    select: (project): MemberDto[] => project.members,
  });
}

/** Utilisateur connecté, ou null hors session (écrans testés sans <AuthProvider>). */
export function useCurrentUser(): UserSummary | null {
  return useContext(AuthContext)?.user ?? null;
}
