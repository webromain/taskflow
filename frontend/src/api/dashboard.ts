import type { DashboardDto } from '@taskflow/shared';
import { apiFetch } from './client';

export function getDashboard() {
  return apiFetch<DashboardDto>('/dashboard');
}
