/** Date sans heure (colonne @db.Date) → "AAAA-MM-JJ". */
export function toDateOnly(date: Date | null): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

/** "AAAA-MM-JJ" → Date à minuit UTC (pour Prisma). null/undefined conservés. */
export function fromDateOnly<T extends string | null | undefined>(
  value: T,
): T extends string ? Date : Exclude<T, string> {
  return (typeof value === 'string' ? new Date(`${value}T00:00:00.000Z`) : value) as never;
}
