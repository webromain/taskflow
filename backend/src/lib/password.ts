import bcrypt from 'bcryptjs';

/** Coût bcrypt en production. Les fixtures de test utilisent un coût plus faible pour aller vite. */
export const BCRYPT_ROUNDS = 10;

export function hashPassword(password: string, rounds = BCRYPT_ROUNDS): Promise<string> {
  return bcrypt.hash(password, rounds);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
