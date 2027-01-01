import type { AuthResponse, UpdateProfileInput } from '@taskflow/shared';
import { apiFetch } from './client';

export function updateProfile(input: UpdateProfileInput) {
  return apiFetch<AuthResponse>('/users/me', { method: 'PATCH', body: JSON.stringify(input) });
}
