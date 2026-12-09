import { healthResponseSchema, type HealthResponse } from '@taskflow/shared';

/**
 * L'API renvoie 200 (tout va bien) ou 503 (API joignable mais base indisponible).
 * Les deux cas ont un corps valide : on ne lève une erreur que si l'API est injoignable.
 */
export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (res.status !== 200 && res.status !== 503) {
    throw new Error(`HTTP ${res.status}`);
  }
  return healthResponseSchema.parse(await res.json());
}
