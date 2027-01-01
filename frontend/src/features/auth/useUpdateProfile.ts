import { useQueryClient } from '@tanstack/react-query';
import type { AuthResponse, UpdateProfileInput } from '@taskflow/shared';
import { queryKeys } from '../../api/queryKeys';
import { updateProfile } from '../../api/users';

/** Enregistre le profil puis met à jour la session et les données qui affichent le nom ou l'e-mail. */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return async (input: UpdateProfileInput) => {
    const updated = await updateProfile(input);
    // Si l'utilisateur s'est déconnecté entre-temps, on ne rouvre pas sa session.
    queryClient.setQueryData<AuthResponse | null>(queryKeys.me, (current) =>
      current?.user.id === updated.user.id ? updated : current,
    );
    void queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[0] !== queryKeys.me[0],
    });
    return updated.user;
  };
}
