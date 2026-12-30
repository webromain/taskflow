import type { ProjectDto } from '@taskflow/shared';
import type { ZodError } from 'zod';
import { ApiError } from '../../api/client';
import { errorMessage } from '../tasks/format';

/** Comme errorMessage, mais un 404 garde le message de l'API (projet, membre ou e-mail inconnu). */
export function projectErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 404) return error.message;
  return errorMessage(error);
}

/** Erreurs de validation zod indexées par champ (la première de chaque champ). */
export function fieldErrorsFromZod(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? '');
    if (!out[field]) out[field] = issue.message;
  }
  return out;
}

/** plural(1, 'membre') → "1 membre" ; plural(3, 'membre') → "3 membres". */
export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count > 1 ? 's' : ''}`;
}

export function totalTasks({ TODO, IN_PROGRESS, DONE }: ProjectDto['taskCounts']): number {
  return TODO + IN_PROGRESS + DONE;
}
