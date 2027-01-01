import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

const NULL_BYTE_MESSAGE = 'Caractère interdit (octet nul)';

/**
 * Cherche un octet nul dans une valeur JSON : chaînes, clés, tableaux et objets imbriqués.
 * Parcours avec une pile explicite : un corps de 100 ko peut contenir des dizaines de milliers de
 * tableaux imbriqués, ce qui ferait déborder la pile d'appels d'une fonction récursive.
 */
export function containsNullByte(value: unknown): boolean {
  const pending: unknown[] = [value];
  while (pending.length > 0) {
    const current = pending.pop();
    if (typeof current === 'string') {
      if (current.includes('\0')) return true;
    } else if (typeof current === 'object' && current !== null) {
      for (const [key, child] of Object.entries(current)) pending.push(key, child);
    }
  }
  return false;
}

/** Champs de premier niveau concernés, pour que le front affiche l'erreur au bon endroit. */
function fieldsWithNullByte(source: unknown): string[] {
  if (typeof source !== 'object' || source === null) return [];
  return Object.entries(source)
    .filter((entry) => containsNullByte(entry))
    .map(([key]) => key.replaceAll('\0', ''));
}

/**
 * Refuse (400) toute requête contenant un octet nul : PostgreSQL ne sait pas le stocker dans un
 * texte, la requête SQL échouerait et l'API répondrait 500. Monté après express.json().
 */
export const rejectNullBytes: RequestHandler = (req, _res, next) => {
  const fields = [...fieldsWithNullByte(req.query), ...fieldsWithNullByte(req.body)];
  // Paramètres d'URL (/:id) : pas encore décodés à ce stade, on cherche donc la forme encodée.
  if (fields.length === 0 && req.originalUrl.includes('%00')) fields.push('url');

  if (fields.length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Données invalides',
      fields.map((field) => ({ field, message: NULL_BYTE_MESSAGE })),
    );
  }
  next();
};
