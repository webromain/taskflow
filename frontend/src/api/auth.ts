import type { AuthResponse, LoginInput, RegisterInput } from '@taskflow/shared';
import { ApiError, apiFetch } from './client';

export function login(input: LoginInput) {
  return apiFetch<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(input) });
}

export function register(input: RegisterInput) {
  return apiFetch<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(input) });
}

export function logout() {
  return apiFetch<void>('/auth/logout', { method: 'POST' });
}

/**
 * Session en cours, ou null si personne n'est connecté (401).
 * Toute autre erreur (réseau, 500…) est levée : elle ne veut PAS dire « non connecté ».
 */
export async function getSession(signal?: AbortSignal): Promise<AuthResponse | null> {
  try {
    return await apiFetch<AuthResponse>('/auth/me', { signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}
