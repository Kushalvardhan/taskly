import type { TaskListParams } from '@/types/task'

/**
 * Central TanStack Query keys. Hierarchical so that invalidating
 * `queryKeys.projects.all` also refreshes every project-scoped query,
 * and `queryKeys.tasks.all(projectId)` refreshes all of a project's tasks.
 */
export const queryKeys = {
  organisation: {
    all: ['organisation'] as const,
    details: () => [...queryKeys.organisation.all, 'details'] as const,
    members: () => [...queryKeys.organisation.all, 'members'] as const,
  },
  projects: {
    all: ['projects'] as const,
    list: () => [...queryKeys.projects.all, 'list'] as const,
    detail: (projectId: number) => [...queryKeys.projects.all, 'detail', projectId] as const,
    members: (projectId: number) => [...queryKeys.projects.all, 'members', projectId] as const,
  },
  tasks: {
    all: (projectId: number) => [...queryKeys.projects.all, 'tasks', projectId] as const,
    list: (projectId: number, params: TaskListParams) =>
      [...queryKeys.tasks.all(projectId), 'list', params] as const,
    detail: (projectId: number, taskId: number) =>
      [...queryKeys.tasks.all(projectId), 'detail', taskId] as const,
    assignmentOptions: (projectId: number, taskId: number) =>
      [...queryKeys.tasks.all(projectId), 'assignment-options', taskId] as const,
  },
}
