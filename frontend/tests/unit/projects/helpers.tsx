import type { MemberDto, ProjectDetailDto, ProjectDto, TaskDto } from '@taskflow/shared';
import { vi } from 'vitest';
import { jsonResponse } from '../../utils';

export const alice: MemberDto = {
  userId: 'alice',
  name: 'Alice Martin',
  email: 'alice@taskflow.dev',
  role: 'ADMIN',
  joinedAt: '2026-12-01T10:00:00.000Z',
};
export const bob: MemberDto = {
  userId: 'bob',
  name: 'Bob Durand',
  email: 'bob@taskflow.dev',
  role: 'MEMBER',
  joinedAt: '2026-12-02T10:00:00.000Z',
};

export function makeProject(overrides: Partial<ProjectDto> = {}): ProjectDto {
  return {
    id: 'p1',
    name: 'Site vitrine',
    description: 'Refonte du site',
    endDate: '2027-01-03',
    myRole: 'ADMIN',
    memberCount: 2,
    taskCounts: { TODO: 2, IN_PROGRESS: 1, DONE: 0 },
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

export function makeDetail(overrides: Partial<ProjectDetailDto> = {}): ProjectDetailDto {
  return { ...makeProject(), members: [alice, bob], ...overrides };
}

export function makeTask(overrides: Partial<TaskDto> = {}): TaskDto {
  return {
    id: 't1',
    title: 'Maquettes',
    description: null,
    priority: 'NORMAL',
    status: 'TODO',
    dueDate: null,
    isOverdue: false,
    isDueSoon: false,
    project: { id: 'p1', name: 'Site vitrine' },
    creator: { id: 'alice', name: 'Alice Martin', email: 'alice@taskflow.dev' },
    assignee: null,
    canEdit: true,
    canDelete: true,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

export const apiError = (status: number, code: string, message: string, field?: string) =>
  jsonResponse(
    { error: { code, message, ...(field ? { details: [{ field, message }] } : {}) } },
    status,
  );

export const noContent = () => new Response(null, { status: 204 });

type Route = (url: URL, body: unknown) => Response | Promise<Response>;

/** Simule l'API à partir d'une table « MÉTHODE /chemin » → réponse. Route absente : 404. */
export function mockApi(routes: Record<string, Route>) {
  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, 'http://localhost');
    const route = routes[`${init.method ?? 'GET'} ${url.pathname}`];
    const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    return route ? route(url, body) : apiError(404, 'NOT_FOUND', 'Route introuvable');
  });
  vi.stubGlobal('fetch', fetchMock);

  /** Appels reçus par une route : corps JSON (écritures) ou query string (lectures). */
  const calls = (method: string, path: string) =>
    fetchMock.mock.calls
      .filter(
        ([input, init]) =>
          (init?.method ?? 'GET') === method &&
          new URL(input, 'http://localhost').pathname === path,
      )
      .map(([input, init]) =>
        typeof init?.body === 'string'
          ? (JSON.parse(init.body) as unknown)
          : new URL(input, 'http://localhost').search,
      );
  return { calls };
}
